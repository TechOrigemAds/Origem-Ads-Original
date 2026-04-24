-- Migration: Add missing columns to ad_accounts for Meta CAPI
-- Purpose: Align schema with lib/ad-exports/meta.ts expectations

-- 1. Add missing columns to ad_accounts
ALTER TABLE public.ad_accounts
  ADD COLUMN IF NOT EXISTS platform text,
  ADD COLUMN IF NOT EXISTS account_id text,
  ADD COLUMN IF NOT EXISTS access_token text,
  ADD COLUMN IF NOT EXISTS pixel_id text,
  ADD COLUMN IF NOT EXISTS test_event_code text,
  ADD COLUMN IF NOT EXISTS token_expires_at timestamptz;

-- 2. Backfill: set platform = provider where platform is null
UPDATE public.ad_accounts
  SET platform = provider
  WHERE platform IS NULL AND provider IS NOT NULL;

-- 3. Fix the wrong pixel_id (was set to App ID instead of real Pixel ID)
-- App ID: 25970783805922562
-- Real Pixel ID: 951309787615178
UPDATE public.ad_accounts
  SET pixel_id = '951309787615178'
  WHERE provider = 'meta' AND (pixel_id IS NULL OR pixel_id = '25970783805922562');

-- 4. Copy access_token from metadata if not already set
-- The OAuth token is stored in metadata -> need to extract it
-- For now, leave access_token null (will be populated by OAuth flow)

-- Verify results
SELECT id, tenant_id, provider, platform, pixel_id, test_event_code, active, status, created_at
  FROM public.ad_accounts
  WHERE provider = 'meta'
  ORDER BY created_at DESC;
