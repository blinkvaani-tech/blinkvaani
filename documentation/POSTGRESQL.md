# Optional PostgreSQL deployment

The launcher uses SQLite by default. Setting BLINKVAANI_POSTGRES_URL selects a separate PostgreSQL database. No records are transferred between backends automatically. The camera, trained models and local stop control still run on the application host.

1. Provision a dedicated, empty PostgreSQL database and a login role that owns its application schema. Use a separate, disposable database for tests.
2. Install the optional driver with `.blinkvaani-env\Scripts\python.exe -m pip install -r postgres-requirements.txt`.
3. Configure BLINKVAANI_POSTGRES_URL outside the project using a libpq connection string. For a remote server, enable certificate verification and configure its trusted CA. Keep the password in a private PostgreSQL password file. Example connection string: `host=db.example.org dbname=blinkvaani user=blinkvaani sslmode=verify-full`.
4. Start the Windows launcher. At startup, BlinkVaani applies the same versioned migrations to its configured PostgreSQL schema. PostgreSQL uses native identities and double-precision timestamps. Existing SQLite data remains in its local file.
5. Use PostgreSQL's pg_dump and pg_restore tools for database backups. Store archives privately. The application’s Windows SQLite backup and restore commands are for the local backend.
6. To test, set BLINKVAANI_TEST_POSTGRES_URL to an explicitly disposable database named blink_test_* and run `.blinkvaani-env\Scripts\python.exe -m unittest discover -s tests -p test_postgres.py -v`. This check creates an isolated schema, exercises migrated APIs and drops only the test schema on exit.

PostgreSQL 17.12 and psycopg 3.3.10 were used for the isolated Windows loopback check. Remote networking, TLS and production backup restoration require verification on the deployment host. PostgreSQL server binaries are not bundled.

