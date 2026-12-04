#!/bin/sh
set -e

# Ensure the data directory exists and is owned by the node user.
# We remove the conditional check because [ -w ] checks if the CURRENT user (root) 
# can write, which is always true. We need to ensure the 'node' user can write.
echo "Ensuring permissions on /usr/src/app/data for user 'node'..."
mkdir -p /usr/src/app/data
chown -R node:node /usr/src/app/data
chmod -R 775 /usr/src/app/data

# Execute the application as the 'node' user using su-exec
# This satisfies the security requirement of running the process as a non-privileged user
exec su-exec node node dist/index.js