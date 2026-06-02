require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { connectDB } = require('../src/config/db');
const User = require('../src/models/User');

async function main(){
  await connectDB();
  const email = process.argv[2] || 'admin@democo.local';
  const newPass = process.argv[3] || 'Admin@123';
  const hash = await bcrypt.hash(newPass, 10);
  const user = await User.findOneAndUpdate({ email }, { password: hash }, { new: true });
  if(user) console.log('Password updated for', user.email);
  else console.log('User not found');
  await mongoose.disconnect();
}

main().catch(err=>{console.error(err); process.exit(1);});
