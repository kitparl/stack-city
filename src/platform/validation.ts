import { z } from 'zod'

// Run before the first schema is constructed, both on the page and in the SQL worker.
// Avoid Zod's dynamic code probe and generated validators under a strict script policy.
z.config({ jitless: true })
