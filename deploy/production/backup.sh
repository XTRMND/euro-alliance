#!/bin/sh
# Nightly backup of the production server (deploy/README.md, «Production»), run by root's cron:
#   15 3 * * * /opt/euro-alliance/backup.sh >> /var/log/eac-backup.log 2>&1
# Dumps the site's and the CRM's databases, then sends the dumps and the site's uploads to the
# restic repository on the Storage Box and thins out old snapshots. Settings: backup.env (copy
# backup.env.example), readable by root only.
set -eu
cd /opt/euro-alliance
# shellcheck disable=SC1091
. ./backup.env
export RESTIC_REPOSITORY RESTIC_PASSWORD_FILE

dumps=/var/backups/eac
install -m 700 -d "$dumps"
echo "== $(date -Is) backup starts"

# Custom format: compressed, and pg_restore can take one table back out of it.
docker exec prod-postgres pg_dump -U euro_alliance -d euro_alliance -Fc > "$dumps/site.dump.part"
mv "$dumps/site.dump.part" "$dumps/site.dump"
docker exec "$CRM_DB_CONTAINER" pg_dump -U "$CRM_DB_USER" -d "$CRM_DB_NAME" -Fc > "$dumps/crm.dump.part"
mv "$dumps/crm.dump.part" "$dumps/crm.dump"

media=$(docker volume inspect -f '{{ .Mountpoint }}' euro-alliance_media)
restic backup --quiet --tag nightly "$dumps" "$media"
restic forget --quiet --tag nightly --keep-daily 7 --keep-weekly 4 --keep-monthly 6 --prune
echo "== $(date -Is) backup done: $(restic snapshots --quiet --tag nightly --compact | tail -n 2 | head -n 1)"
