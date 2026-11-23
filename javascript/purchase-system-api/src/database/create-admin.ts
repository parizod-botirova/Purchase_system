import { fileURLToPath } from 'node:url';
import type { DataSource } from 'typeorm';
import { createDataSource } from '@configs/database.js';
import { hashPassword } from '@shared/utils/bcrypt.js';

/**
 * Dev CLI: create a user (default role `org_admin`) with a known password, ready to sign in
 * (no forced password change). The login ID is the generated `<PREFIX>-00000` number, printed
 * at the end. Run: `node dist/database/create-admin.js --name "First Last" --password "secret"`.
 */
interface Args {
  name: string;
  password: string;
  roleCode: string;
}

function parseArgs(argv: string[]): Args {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--name' || a === '-n') out.name = argv[++i] ?? '';
    else if (a === '--password' || a === '-p') out.password = argv[++i] ?? '';
    else if (a === '--role' || a === '-r') out.role = argv[++i] ?? '';
  }
  const name = out.name?.trim();
  const password = out.password;
  if (!name || !password) {
    throw new Error(
      'usage: create-admin --name "First Last" --password "secret" [--role org_admin]',
    );
  }
  if (password.length < 8) throw new Error('password must be at least 8 characters');
  return { name, password, roleCode: out.role?.trim() || 'org_admin' };
}

async function createAdmin(db: DataSource, args: Args): Promise<string> {
  return db.transaction(async (tx) => {
    const roles = await tx.query<{ id: string; id_prefix: string }[]>(
      `SELECT id, id_prefix FROM roles WHERE code = $1`,
      [args.roleCode],
    );
    const role = roles[0];
    if (!role) throw new Error(`role not found: ${args.roleCode}`);

    // Reuse any non-head active position, else make one in the first department.
    let positionId = (
      await tx.query<{ id: string }[]>(
        `SELECT id FROM positions WHERE is_head = false AND is_active = true
         ORDER BY created_at LIMIT 1`,
      )
    )[0]?.id;
    if (!positionId) {
      const dept = (
        await tx.query<{ id: string }[]>(
          `SELECT id FROM departments ORDER BY created_at LIMIT 1`,
        )
      )[0];
      if (!dept) throw new Error('no department exists — run the seed first');
      const pt = (
        await tx.query<{ id: string }[]>(
          `SELECT id FROM position_types ORDER BY code LIMIT 1`,
        )
      )[0];
      if (!pt) throw new Error('no position types exist — run the seed first');
      positionId = (
        await tx.query<{ id: string }[]>(
          `INSERT INTO positions (department_id, position_type_id, name_uz, is_head, is_active)
           VALUES ($1, $2, 'CLI administrators', false, true) RETURNING id`,
          [dept.id, pt.id],
        )
      )[0].id;
    }

    const seq = await tx.query<{ last_value: number }[]>(
      `INSERT INTO sequences (prefix, year, last_value) VALUES ($1, 0, 1)
       ON CONFLICT (prefix, year) DO UPDATE SET last_value = sequences.last_value + 1
       RETURNING last_value`,
      [role.id_prefix],
    );
    const number = `${role.id_prefix}-${String(seq[0].last_value).padStart(5, '0')}`;

    const parts = args.name.split(/\s+/);
    const lastName = parts[0];
    const firstName = parts.slice(1).join(' ') || parts[0];
    const passwordHash = await hashPassword(args.password);

    const userId = (
      await tx.query<{ id: string }[]>(
        `INSERT INTO users (number, status, position_id, created_by)
         VALUES ($1, 'active', $2, NULL) RETURNING id`,
        [number, positionId],
      )
    )[0].id;
    await tx.query(
      `INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES ($1, $2, NULL)`,
      [userId, role.id],
    );
    await tx.query(
      `INSERT INTO user_profiles (user_id, last_name, first_name, middle_name, phone, email)
       VALUES ($1, $2, $3, NULL, NULL, NULL)`,
      [userId, lastName, firstName],
    );
    await tx.query(`INSERT INTO user_settings (user_id, locale) VALUES ($1, 'uz')`, [userId]);
    await tx.query(
      `INSERT INTO user_security (user_id, password_hash, must_change_password, temp_password_expires_at)
       VALUES ($1, $2, false, NULL)`,
      [userId, passwordHash],
    );
    return number;
  });
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const db = await createDataSource().initialize();
  try {
    const number = await createAdmin(db, args);
    console.log(
      `Created ${args.roleCode} user: ${number}\n  Sign in with ID "${number}" and the password you set.`,
    );
  } finally {
    await db.destroy();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
