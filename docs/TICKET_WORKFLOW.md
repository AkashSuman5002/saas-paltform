# Ticket System Workflow

## Overview
The ticket system now implements a three-stage workflow: **Pending → Accepted → Closed**

## Workflow Steps

### 1. User Raises a Ticket
- User fills out the ticket form with:
  - Subject (problem name)
  - Priority (low, normal, high)
  - Description (problem details)
- Ticket is created with status: **PENDING**
- User sees the ticket in their list but cannot chat yet

### 2. Staff Accepts the Ticket
- Staff members see all pending tickets in their organization
- Ticket list shows only the **problem name (subject)** initially
- Staff clicks on a ticket to view details
- Staff must click **"Accept Ticket"** button to take ownership
- Once accepted:
  - Status changes to: **ACCEPTED**
  - Staff member is assigned to the ticket
  - Chat becomes available for both user and staff

### 3. Chat Communication
- After acceptance, both user and staff can exchange messages
- Messages appear in real-time (auto-refresh every 4 seconds)
- Chat interface shows:
  - Sender name and role
  - Message content
  - Timestamp

### 4. Ticket Closure
- Either user or staff can close the ticket
- Status changes to: **CLOSED**
- No further messages can be sent
- Ticket can be reopened if needed

## UI Features

### Ticket List View
- Shows only problem names (subjects) - **not the full chat**
- Displays ticket status with color coding:
  - 🟡 **Pending** (amber) - Waiting for staff acceptance
  - 🟢 **Accepted** (teal) - Active conversation
  - ⚫ **Closed** (gray) - Resolved
- Shows priority and creation date
- Click to open the chat view

### Chat View
- Opens when clicking on a ticket from the list
- Shows full conversation history
- Accept button for staff (only on pending tickets)
- Reply input field (only on accepted tickets)
- Close/Reopen button

## Status Dashboard
Shows ticket counts:
- **Total** - All tickets
- **Pending** - Awaiting staff acceptance
- **Accepted** - Active conversations
- **Closed** - Resolved tickets

## Permissions Required

### For Users:
- Can raise tickets
- Can view their own tickets
- Can reply once ticket is accepted
- Can close their own tickets

### For Staff:
- `tickets.view` - View tickets in their organization
- `tickets.reply` - Reply to accepted tickets
- `tickets.close` - Close tickets

## Key Changes from Previous Version

1. **Three-stage status** instead of two (open/closed)
2. **Staff must accept** tickets before chatting
3. **Ticket list shows only subjects** - chat opens on click
4. **Users cannot chat** until staff accepts
5. **Staff can see all org tickets** (not just assigned ones)
6. **Acceptance assigns** the ticket to the staff member

## API Endpoints

- `GET /api/tickets` - List tickets
- `POST /api/tickets` - Create ticket (users only)
- `GET /api/tickets/:id` - Get ticket details with messages
- `POST /api/tickets/:id/accept` - Accept ticket (staff only)
- `POST /api/tickets/:id/messages` - Send message
- `PATCH /api/tickets/:id/status` - Close/reopen ticket

## Database Schema

### Ticket Model
```javascript
{
  subject: String,           // Problem name
  status: String,            // 'pending', 'accepted', 'closed'
  priority: String,          // 'low', 'normal', 'high'
  user_id: ObjectId,         // Ticket creator
  assigned_staff_id: ObjectId, // Staff who accepted
  organization_id: ObjectId,
  messages: [Message],       // Chat messages
  accepted_at: Date,         // When staff accepted
  closed_at: Date,           // When ticket was closed
  createdAt: Date,
  updatedAt: Date
}
```

### Message Schema
```javascript
{
  sender_id: ObjectId,
  sender_role: String,       // 'user', 'staff', etc.
  body: String,              // Message content
  createdAt: Date
}
```
