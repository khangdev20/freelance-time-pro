const { Client } = require('pg');

async function main() {
  const client = new Client({ connectionString: "postgres://postgres:postgres@localhost:5432/freelancetime-pro-dev" });
  await client.connect();
  const sql = `
  ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
  
  CREATE OR REPLACE FUNCTION protect_role_change()
  RETURNS TRIGGER AS $$
  BEGIN
    IF OLD.role IS NOT NULL AND NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Role field is read-only after initial sync';
    END IF;
    RETURN NEW;
  END;
  $$ LANGUAGE plpgsql;

  DROP TRIGGER IF EXISTS trg_protect_role_change ON public.users;
  CREATE TRIGGER trg_protect_role_change
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION protect_role_change();

  DROP POLICY IF EXISTS "Users can read all users" ON public.users;
  CREATE POLICY "Users can read all users" ON public.users
    FOR SELECT USING (true);
    
  DROP POLICY IF EXISTS "Users can update own details" ON public.users;
  CREATE POLICY "Users can update own details" ON public.users
    FOR UPDATE USING (id = current_setting('request.jwt.claim.sub', true)::text) WITH CHECK (id = current_setting('request.jwt.claim.sub', true)::text);
  `;
  try {
    await client.query(sql);
    console.log("RLS setup successful");
  } catch (err) {
    console.error("Error setting up RLS:", err);
  } finally {
    await client.end();
  }
}
main();
