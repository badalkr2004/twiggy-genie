import { Router } from 'express';
import { requireUser } from '../../shared/auth.middleware.js';
import { adminService } from './admin.service.js';

export const adminRoutes = Router()
  .get('/admin/overview', requireUser, async (_req, res) => {
    res.json(await adminService.overview());
  })
  .get('/admin/evals', requireUser, (_req, res) => {
    res.json(adminService.evals());
  });
