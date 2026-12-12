/// <reference types="vite/client" />

import { TestCase } from "./cases"

const modules = import.meta.glob<{ default: typeof TestCase }>("./modules/**/*.ts", { eager: true })

Object.values(modules).forEach((module) => module.default.defineModule())
