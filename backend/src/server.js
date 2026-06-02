require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { connectDB, isMongoReady, getDatabaseMode } = require('./config/db');

const authRoutes = require('./routes/authRoutes');
const planRoutes = require('./routes/planRoutes');
const subscriptionRoutes = require('./routes/subscriptionRoutes');
const purchaseRoutes = require('./routes/purchaseRoutes');
const organizationRoutes = require('./routes/organizationRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const userRoutes = require('./routes/userRoutes');
const staffRoutes = require('./routes/staffRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const ticketRoutes = require('./routes/ticketRoutes');
const { isRazorpayConfigured } = require('./lib/razorpay');

const app = express();
const port = process.env.PORT || 5000;

app.use(cors({ origin: process.env.CLIENT_URL || '*' }));
app.use(express.json());
app.use(morgan('dev'));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'saas-backend',
    database: getDatabaseMode(),
    mongoReady: isMongoReady(),
    razorpay: isRazorpayConfigured()
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/plans', planRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/purchases', purchaseRoutes);
app.use('/api/organizations', organizationRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/users', userRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/tickets', ticketRoutes);

connectDB()
  .then(() => {
    const mode = getDatabaseMode();
    app.listen(port, () => {
      console.log(`Backend running on http://localhost:${port}`);
      console.log(`Data store: ${mode}${mode === 'mongodb' ? ' (persistent)' : ' (demo JSON — not for production)'}`);
      console.log(`Payments: ${isRazorpayConfigured() ? 'Razorpay (live)' : 'Demo only — set RAZORPAY_KEY_ID in .env'}`);
    });
  })
  .catch((error) => {
    console.error('Database connection failed:', error.message);
    process.exit(1);
  });
