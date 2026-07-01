import { bootstrap } from '@internal/bootstrap.tsx'
import { App } from './app/App'
import { appInit } from './app/app-init.ts'
import './app/http'
import './styles/index.css'

bootstrap({ App, appInit })
