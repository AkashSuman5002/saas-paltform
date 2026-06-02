require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
const mongoose = require('mongoose');

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGODB_URI is missing in .env');
  process.exit(1);
}

console.log('Testing:', uri.replace(/:([^:@/]+)@/, ':***@'));

mongoose
  .connect(uri, { serverSelectionTimeoutMS: 10000 })
  .then(() => {
    console.log('OK — connected to', mongoose.connection.name);
    return mongoose.disconnect();
  })
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Failed:', err.message);
    if (uri.includes('xxxxx') || uri.includes('USER:PASSWORD')) {
      console.error('\nYour .env still has the example URI. Use the real string from MongoDB Atlas.');
    } else if (err.message.includes('authentication')) {
      console.error('\nWrong database username/password. Atlas → Database Access → edit user password.');
    } else if (err.message.includes('ECONNREFUSED') || err.message.includes('querySrv')) {
      console.error('\nBad host in URI, or DNS/network issue. Copy the URI again from Atlas Connect → Drivers.');
    }
    process.exit(1);
  });
