require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const User = require('../src/models/User');

async function main(){
  await connectDB();
  const users = await User.find({}).select('email name role organization_id');
  console.log('Users:');
  users.forEach(u => console.log(u._id.toString(), u.email, u.name, u.role, u.organization_id && u.organization_id.toString()));
  await mongoose.disconnect();
}

main().catch(err=>{console.error(err); process.exit(1);});
