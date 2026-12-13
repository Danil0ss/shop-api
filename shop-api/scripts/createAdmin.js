require('dotenv').config({ quiet: true });
const { sequelize, User } = require('../models');
const { readProfileName } = require('../lib/conversation');
const { readCredentials, hashPassword, checkPassword } = require('../services/authService');

async function createAdmin() {
  const { email, password } = readCredentials({
    email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD
  }, true);
  const name = process.env.ADMIN_NAME ? readProfileName(process.env.ADMIN_NAME) : undefined;
  const [user, created] = await User.findOrCreate({
    where: { email },
    defaults: { name, passwordHash: await hashPassword(password), role: 'admin' }
  });
  if (!created) {
    if (!(await checkPassword(password, user.passwordHash))) {
      throw new Error('Для повышения роли укажите действующий пароль этого аккаунта.');
    }
    await user.update({ role: 'admin', name: name ?? user.name });
  }
  console.log(`Администратор: ${user.email}`);
}

createAdmin().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => sequelize.close());
