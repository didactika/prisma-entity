---
id: VIS
status: draft
origin: code
sourceOfTruth: code
---

# Vision

## Problem

Code that uses Prisma repeats the same preparation around each model: filters, searches, upserts, batches and relation links.

## Users

Developers of TypeScript backends that use Prisma 6.

## Goals

Offer those operations through one class for each model, over the Prisma client of the application.

## Out of scope

Schema, migrations, connections and permissions.
