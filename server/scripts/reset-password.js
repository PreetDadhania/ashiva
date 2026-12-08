// Sets a new password for a company login. There is no email reset, so use this if someone forgets theirs.
//
//   cd server
//   node scripts/reset-password.js <username> <new-password>
//
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { User } = require('../src/models');

const [, , usernameArg, newPassword] = process.argv;

(async () => {
  if (!usernameArg || !newPassword) {
    console.log('Usage: node scripts/reset-password.js <username> <new-password>');
    process.exit(1);
  }
  if (newPassword.length < 6 || newPassword.length > 72) {
    console.log('The new password must be 6 to 72 characters.');
    process.exit(1);
  }
  if (!process.env.MONGO_URI) {
    console.log('MONGO_URI is missing. Check server/.env');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  const user = await User.findOne({ username: usernameArg.trim().toLowerCase() });
  if (!user) {
    console.log(`No account with the username "${usernameArg}".`);
    await mongoose.disconnect();
    process.exit(1);
  }
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();
  console.log(`Password changed for "${user.username}" (${user.companyName}).`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error('Failed:', e.message);
  process.exit(1);
});
