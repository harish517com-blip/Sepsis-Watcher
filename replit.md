# SepsisWatch Pro — Sepsis Early Warning System

## Overview

A full-stack AI-powered Sepsis Early Warning System for real-time clinical monitoring and early sepsis detection. Built for ICU doctors and nurses.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite (artifacts/sepsis-dashboard)
- **API framework**: Express 5 (artifacts/api-server)
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (zod/v4), drizzle-zod
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Charts**: Recharts
- **Styling**: Tailwind CSS v4

## Architecture

- **Frontend** (`artifacts/sepsis-dashboard`) — React + Vite SPA at `/`
- **API Server** (`artifacts/api-server`) — Express 5 REST API at `/api`
- **DB Schema** (`lib/db/src/schema/patients.ts`) — PostgreSQL via Drizzle ORM
- **Prediction logic** (`artifacts/api-server/src/lib/sepsisPredictor.ts`) — Hybrid rule-based + feature engineering

## Features

- **Real-time Dashboard**: Vitals input form with all clinical parameters
- **AI Risk Scoring**: Hybrid XGBoost-style logic — if BP < 80 → immediate High Risk; else → feature engineering model
- **Shock Index**: HR / BP calculation with risk weighting
- **Risk Categories**: Low (green), Medium (amber), High (red) with visual gauge
- **Real-time Charts**: HR, Temperature, SpO2 trend lines (Recharts)
- **Smartwatch Simulation**: SepsisWatch Pro mock device, polls `/api/simulate` every 2s
- **Emergency Alert**: Auto-show banner when High risk detected
- **Dashboard Stats**: Total predictions, risk distribution, average score
- **History Page**: Last 10 patient records with delete and PDF report download
- **Dark Mode**: Default dark theme with toggle

## API Endpoints

- `GET /api/healthz` — health check
- `POST /api/predict` — submit vitals, get risk score + explanation
- `GET /api/history` — last 10 records
- `DELETE /api/history/:id` — delete a record
- `GET /api/simulate` — simulated smartwatch vitals
- `GET /api/stats` — dashboard aggregate stats

## Database

Table: `patients`
- id, heart_rate, temperature, bp, resp_rate, spo2, lactate?, wbc?
- risk_score, risk_level, explanation, shock_index, timestamp

## Key Commands

- `pnpm run typecheck` — full typecheck
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes
- `pnpm --filter @workspace/api-server run dev` — run API server locally
