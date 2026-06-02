require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const User = require('../src/models/User');

async function main(){
  await connectDB();
  const email = process.argv[2] || 'admin@democo.local';
  const password = process.argv[3] || 'Admin@123';
  const user = await User.findOne({ email });
  if(!user){
    console.log('User not found');
    process.exit(1);
  }
  const isMatch = await bcrypt.compare(password, user.password);
  console.log('User found:', user.email, 'match:', isMatch);
  await mongoose.disconnect();
}

main().catch(err=>{console.error(err); process.exit(1);});
