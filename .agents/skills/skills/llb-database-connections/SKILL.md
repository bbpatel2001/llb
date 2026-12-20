---
name: llb-database-connections
description: Use when connecting to, importing into, or verifying the LLB local or production MongoDB databases.
---

# LLB Database Connections

Use this runbook instead of rediscovering the database configuration.

## Targets

- Local MongoDB: database `llb`, URI `mongodb://localhost:27017/llb`.
- Production MongoDB: database `llb_platform`, credentials are stored outside the repository in `C:\projects\LLB\eduction-atlas-credentials.env`.

Never print, paste, commit, or include production credentials in source files, scripts, chat, or command output.

## Local connection check

Run from `C:\projects\LLB\backend`:

```powershell
Get-Service MongoDB
$env:IMPORT_TARGET = 'local'
$env:MONGODB_URI = 'mongodb://localhost:27017/llb'
npx tsx -e "import mongoose from 'mongoose'; mongoose.connect('mongodb://localhost:27017/llb').then(async()=>{console.log('local MongoDB connected');await mongoose.disconnect()}).catch(e=>{console.error(e.message);process.exit(1)})"
```

Start the service only when the service check shows it is stopped:

```powershell
Start-Service MongoDB
```

## Production connection check

Run from `C:\projects\LLB\backend`. Load the external credential file with override and explicitly select `llb_platform`:

```powershell
npx tsx -e '(async()=>{const dotenv=(await import("dotenv")).default; dotenv.config({path:"../backend/.env"}); dotenv.config({path:"../eduction-atlas-credentials.env",override:true}); process.env.MONGODB_URI=""; process.env.MONGODB_DB_NAME="llb_platform"; const {connectDB,disconnectDB}=await import("./src/config/database"); const mongoose=(await import("mongoose")).default; await connectDB(); console.log(JSON.stringify({database:mongoose.connection.name,host:mongoose.connection.host,readyState:mongoose.connection.readyState})); await disconnectDB()})()'
```

The empty `MONGODB_URI` assignment is intentional: it prevents `backend/.env` from overriding the production `CONNECTION_STRING`. Do not copy production credentials into `backend/.env`.

## Import target selection

For an importer that supports both targets:

```powershell
# Local
$env:IMPORT_TARGET = 'local'
$env:MONGODB_URI = 'mongodb://localhost:27017/llb'

# Production
$env:IMPORT_TARGET = 'production'
$env:ANSWER_STORAGE_PROVIDER = 'mongo'
```

Production importers must load `eduction-atlas-credentials.env` themselves, with `override: true`, set `MONGODB_URI` to an empty string, and set `MONGODB_DB_NAME` to `llb_platform`. Do not rely on a shell dump of credential values.

## Completion rule

A task involving both databases is complete only after both connection/import commands return success and both targets are verified. Report local verification as pending if local MongoDB is unavailable; do not claim parity.
