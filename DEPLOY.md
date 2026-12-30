# Server Deployment & Safe Updates

All channels, calendar entries, and uploaded files are stored in:

- `DATABASE`: `<DATA_DIR>/database.sqlite`
- `UPLOADS`: `<DATA_DIR>/uploads/`

By default `DATA_DIR` is `./data`, which is ignored in `.gitignore` along with `*.sqlite*`, `*.db*`, and `uploads/` so GitHub updates never overwrite your data.

## Best practice for VPS / Docker updates

Keep your data **outside** the Git repository folder so even re-cloning or resetting the repo cannot touch it:

1. Create a persistent folder once on your server:
   ```bash
   sudo mkdir -p /var/lib/yt-calendar-data
   ```
2. Set `DATA_DIR` in your server `.env` file (or Docker environment):
   ```env
   DATA_DIR="/var/lib/yt-calendar-data"
   ```
3. To update safely from GitHub:
   ```bash
   git pull
   npm install
   npm run build
   # Restart your process manager (e.g. pm2 restart all / systemctl restart ...)
   ```

The server creates tables only if they do not exist (`CREATE TABLE IF NOT EXISTS`) and flushes SQLite safely on `SIGINT`/`SIGTERM` restarts.
