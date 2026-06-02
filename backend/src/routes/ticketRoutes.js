const express = require('express');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const { auth } = require('../middleware/auth');
const { isMongoReady } = require('../config/db');
const demoStore = require('../lib/demoStore');

const router = express.Router();

function hasPermission(actor, permission) {
  return actor.role === 'staff' && Array.isArray(actor.permissions) && actor.permissions.includes(permission);
}

async function resolveActor(req) {
  if (!isMongoReady()) return demoStore.findUserById(req.user.id);
  return User.findById(req.user.id).select('-password');
}

function canAccessTicket(actor, ticket) {
  if (!actor || !ticket) return false;
  const ticketUser = ticket.user_id;
  const ticketUserId = ticketUser && typeof ticketUser === 'object' ? ticketUser._id || ticketUser.id : ticketUser;
  const ticketStaff = ticket.assigned_staff_id;
  const ticketStaffId = ticketStaff && typeof ticketStaff === 'object' ? ticketStaff._id || ticketStaff.id : ticketStaff;

  if (actor.role === 'staff') {
    return (
      hasPermission(actor, 'tickets.view') &&
      String(actor.organization_id || '') === String(ticket.organization_id || '')
    );
  }
  return actor.role === 'user' && String(ticketUserId || '') === String(actor._id || actor.id);
}

function canAcceptTicket(actor, ticket) {
  if (!actor || !ticket || ticket.status !== 'pending') return false;
  if (actor.role !== 'staff') return false;
  return hasPermission(actor, 'tickets.view') && 
         String(actor.organization_id || '') === String(ticket.organization_id || '');
}

function canReplyTicket(actor, ticket) {
  if (!canAccessTicket(actor, ticket) || ticket.status === 'closed') return false;
  if (ticket.status === 'pending' && actor.role === 'user') return false;
  if (actor.role === 'user') return true;
  return hasPermission(actor, 'tickets.reply') && ticket.status === 'accepted';
}

function canCloseTicket(actor, ticket) {
  if (!canAccessTicket(actor, ticket)) return false;
  if (actor.role === 'user') return String(ticket.user_id?._id || ticket.user_id || '') === String(actor._id || actor.id);
  return hasPermission(actor, 'tickets.close');
}

function serializeMessage(message) {
  return {
    id: (message._id || message.id).toString(),
    sender_id: (message.sender_id?._id || message.sender_id).toString(),
    sender_name: message.sender_id?.name || message.sender_name || 'Unknown',
    sender_role: message.sender_role,
    body: message.body,
    created_at: message.created_at || message.createdAt
  };
}

function serializeTicket(ticket, includeMessages = false) {
  const user = ticket.user_id;
  const staff = ticket.assigned_staff_id;
  const result = {
    id: (ticket._id || ticket.id).toString(),
    subject: ticket.subject,
    status: ticket.status,
    priority: ticket.priority || 'normal',
    user_id: (user?._id || user).toString(),
    user: user && typeof user === 'object' ? { id: (user._id || user.id).toString(), name: user.name, email: user.email } : null,
    assigned_staff_id: staff ? (staff._id || staff.id || staff).toString() : null,
    assigned_staff: staff && typeof staff === 'object' ? { id: (staff._id || staff.id).toString(), name: staff.name, email: staff.email } : null,
    organization_id: ticket.organization_id || null,
    created_at: ticket.created_at || ticket.createdAt,
    updated_at: ticket.updated_at || ticket.updatedAt,
    accepted_at: ticket.accepted_at || null,
    closed_at: ticket.closed_at || null,
    last_message: ticket.messages?.length ? serializeMessage(ticket.messages[ticket.messages.length - 1]) : null
  };
  if (includeMessages) result.messages = (ticket.messages || []).map(serializeMessage);
  return result;
}

router.get('/', auth, async (req, res) => {
  try {
    const actor = await resolveActor(req);
    if (!actor) return res.status(404).json({ message: 'Current user not found' });

    if (!isMongoReady()) {
      const tickets = await demoStore.listTicketsForActor(actor);
      return res.json({ tickets });
    }

    const query = {};
    if (actor.role === 'user') query.user_id = actor._id;
    else if (actor.role === 'staff') {
      if (!hasPermission(actor, 'tickets.view')) return res.status(403).json({ message: 'You do not have permission to view tickets' });
      query.organization_id = actor.organization_id;
    } else {
      return res.status(403).json({ message: 'Tickets are handled by staff support' });
    }

    const tickets = await Ticket.find(query)
      .populate('user_id', 'name email')
      .populate('assigned_staff_id', 'name email')
      .populate('messages.sender_id', 'name email')
      .sort({ updatedAt: -1 });
    return res.json({ tickets: tickets.map((ticket) => serializeTicket(ticket)) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load tickets', error: error.message });
  }
});

router.post('/', auth, async (req, res) => {
  try {
    const actor = await resolveActor(req);
    if (!actor || actor.role !== 'user') return res.status(403).json({ message: 'Only users can raise tickets' });

    const subject = String(req.body.subject || '').trim();
    const body = String(req.body.body || '').trim();
    const priority = ['low', 'normal', 'high'].includes(req.body.priority) ? req.body.priority : 'normal';
    if (!subject || !body) return res.status(400).json({ message: 'Subject and message are required' });

    if (!isMongoReady()) {
      const ticket = await demoStore.createTicket({
        subject,
        body,
        priority,
        user: actor
      });
      return res.status(201).json({ message: 'Ticket raised', ticket });
    }

    const ticket = await Ticket.create({
      subject,
      priority,
      user_id: actor._id,
      assigned_staff_id: actor.assigned_staff_id || null,
      organization_id: actor.organization_id || null,
      messages: [{ sender_id: actor._id, sender_role: actor.role, body }]
    });
    await ticket.populate('user_id', 'name email');
    await ticket.populate('assigned_staff_id', 'name email');
    await ticket.populate('messages.sender_id', 'name email');
    return res.status(201).json({ message: 'Ticket raised', ticket: serializeTicket(ticket, true) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to raise ticket', error: error.message });
  }
});

router.get('/:ticketId', auth, async (req, res) => {
  try {
    const actor = await resolveActor(req);
    if (!actor) return res.status(404).json({ message: 'Current user not found' });

    if (!isMongoReady()) {
      const ticket = await demoStore.getTicketForActor(req.params.ticketId, actor);
      if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
      return res.json({ ticket });
    }

    const ticket = await Ticket.findById(req.params.ticketId)
      .populate('user_id', 'name email')
      .populate('assigned_staff_id', 'name email')
      .populate('messages.sender_id', 'name email');
    if (!ticket || !canAccessTicket(actor, ticket)) return res.status(404).json({ message: 'Ticket not found' });
    return res.json({ ticket: serializeTicket(ticket, true) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load ticket', error: error.message });
  }
});

router.post('/:ticketId/messages', auth, async (req, res) => {
  try {
    const actor = await resolveActor(req);
    const body = String(req.body.body || '').trim();
    if (!body) return res.status(400).json({ message: 'Message is required' });

    if (!isMongoReady()) {
      const ticket = await demoStore.addTicketMessage(req.params.ticketId, actor, body);
      if (!ticket) return res.status(404).json({ message: 'Ticket not found or closed' });
      return res.json({ message: 'Message sent', ticket });
    }

    const ticket = await Ticket.findById(req.params.ticketId);
    if (!ticket || !canReplyTicket(actor, ticket)) return res.status(403).json({ message: 'You cannot reply to this ticket' });
    ticket.messages.push({ sender_id: actor._id, sender_role: actor.role, body });
    await ticket.save();
    await ticket.populate('user_id', 'name email');
    await ticket.populate('assigned_staff_id', 'name email');
    await ticket.populate('messages.sender_id', 'name email');
    return res.json({ message: 'Message sent', ticket: serializeTicket(ticket, true) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to send message', error: error.message });
  }
});

router.post('/:ticketId/accept', auth, async (req, res) => {
  try {
    const actor = await resolveActor(req);
    if (!actor) return res.status(404).json({ message: 'Current user not found' });

    if (!isMongoReady()) {
      return res.status(501).json({ message: 'Accept ticket not supported in demo mode' });
    }

    const ticket = await Ticket.findById(req.params.ticketId);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
    if (!canAcceptTicket(actor, ticket)) {
      return res.status(403).json({ message: 'You cannot accept this ticket' });
    }

    ticket.status = 'accepted';
    ticket.assigned_staff_id = actor._id;
    ticket.accepted_at = new Date();
    await ticket.save();
    await ticket.populate('user_id', 'name email');
    await ticket.populate('assigned_staff_id', 'name email');
    await ticket.populate('messages.sender_id', 'name email');
    return res.json({ message: 'Ticket accepted', ticket: serializeTicket(ticket, true) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to accept ticket', error: error.message });
  }
});

router.patch('/:ticketId/status', auth, async (req, res) => {
  try {
    const actor = await resolveActor(req);
    const status = req.body.status === 'closed' ? 'closed' : 'accepted';

    if (!isMongoReady()) {
      const ticket = await demoStore.updateTicketStatus(req.params.ticketId, actor, status);
      if (!ticket) return res.status(403).json({ message: 'You cannot update this ticket' });
      return res.json({ message: 'Ticket updated', ticket });
    }

    const ticket = await Ticket.findById(req.params.ticketId);
    if (!ticket || !canCloseTicket(actor, ticket)) return res.status(403).json({ message: 'You cannot update this ticket' });
    ticket.status = status;
    ticket.closed_at = status === 'closed' ? new Date() : null;
    await ticket.save();
    await ticket.populate('user_id', 'name email');
    await ticket.populate('assigned_staff_id', 'name email');
    await ticket.populate('messages.sender_id', 'name email');
    return res.json({ message: 'Ticket updated', ticket: serializeTicket(ticket, true) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update ticket', error: error.message });
  }
});

module.exports = router;
