#!/usr/bin/env node

import { main } from './workbench.mjs'

await main(process.argv.slice(2))
