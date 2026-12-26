import { Router } from 'express';
import { requireUser } from '../../shared/auth.middleware.js';
import { listRestaurants, menu, restaurantDetail, search } from './catalog.controller.js';

export const catalogRoutes = Router()
  .get('/search', requireUser, search)
  .get('/restaurants', requireUser, listRestaurants)
  .get('/restaurants/:id', requireUser, restaurantDetail)
  .get('/restaurants/:id/menu', requireUser, menu);
