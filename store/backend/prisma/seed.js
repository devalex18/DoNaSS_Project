require('dotenv').config();
const bcrypt = require('bcrypt');
const prisma = require('../dist/config/db').default;
const { required } = require('../dist/config/index');
const { ROLES, SECURITY } = require('../dist/config/constants');

async function main() {
  const email = required('ADMIN_EMAIL');
  const password = required('ADMIN_PASSWORD');
  const name = required('ADMIN_NAME');

  const passwordHash = await bcrypt.hash(password, SECURITY.BCRYPT_ROUNDS);

  const admin = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      name,
      email,
      passwordHash,
      role: ROLES.ADMIN,
      isActive: true,
      mustChangePassword: false,
    },
  });

  console.log(`Usuario administrador listo: ${admin.email} (id: ${admin.id})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
