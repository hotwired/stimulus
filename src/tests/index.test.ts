/// <reference types="vite/client" />

import type { TestCase } from "./cases"

const modules = import.meta.glob<{ default: typeof TestCase }>("./modules/**/*.ts", { eager: true })

Object.values(modules).forEach((module) => module.default.defineModule())
