#!/bin/sh
(
set -eu
(cd /catalog && MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -e 'source init.sql')
# The official image can escape underscores in schema grants. Reset only this
# dedicated container user before granting the runtime operations.
MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot <<'SQL'
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'mart_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `virtualmart\_db`.* TO 'mart_app'@'%';
SQL
)
