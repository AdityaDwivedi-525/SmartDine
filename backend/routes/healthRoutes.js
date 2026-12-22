import { Router } from 'express'
import {
  getDatabaseReadiness,
  getHealth,
} from '../controllers/healthController.js'

const router = Router()

router.get('/', getHealth)
router.get('/db', getDatabaseReadiness)

export default router
