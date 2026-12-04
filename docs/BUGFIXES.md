# Bug Fixes

## 2025-01-04

### Fixed: Invalid Date Error in Daily Specials
**Issue**: `invalid input syntax for type date: "CURRENT_DATE"` error when saving daily specials  
**Cause**: The string `"CURRENT_DATE"` was being passed as a parameter value instead of using an actual date  
**Fix**: Changed to use `new Date().toISOString().split('T')[0]` to generate actual date string (YYYY-MM-DD format)  
**Commit**: c7eb5fe  
**Files**: `app/actions/admin.ts`

### Fixed: SSL Mode Warnings from pg Library
**Issue**: Multiple security warnings about SSL modes from Node.js pg library:
```
Warning: SECURITY WARNING: The SSL modes 'prefer', 'require', and 'verify-ca' are treated as aliases for 'verify-full'.
In the next major version (pg-connection-string v3.0.0 and pg v9.0.0), these modes will adopt standard libpq semantics...
```
**Cause**: Postgres connection strings without explicit `sslmode` parameter  
**Fix**: Explicitly append `sslmode=verify-full` to both pooled and unpooled connection strings if not already present  
**Commit**: 3a63ec8  
**Files**: `lib/db/index.ts`

## Testing

After these fixes:
- ✅ Build passes: 20 routes, 0 errors
- ✅ Daily specials save correctly
- ✅ No SSL warnings in console
- ✅ All database connections use secure SSL mode

## Repository

All fixes pushed to: https://github.com/shaikhaltamash69/NFC-Restaurant-Menu-Platform

Latest commits:
```
3a63ec8 Fix: Suppress SSL mode warnings from pg library
c7eb5fe Fix: Replace CURRENT_DATE string parameter with actual date value
9f94199 Add contributor information and attribution
02bcd67 Complete migration from Supabase to Neon
```
