import type { RequestHandler } from 'express';
import { catalogService } from './catalog.service.js';
import { restaurantsQuery, searchInput } from './catalog.schema.js';

export const search: RequestHandler = async (req, res) => {
  res.json(await catalogService.search(res.locals.user, searchInput.parse(req.query)));
};
export const listRestaurants: RequestHandler = async (req, res) => {
  res.json(await catalogService.listRestaurants(res.locals.user, restaurantsQuery.parse(req.query)));
};
export const restaurantDetail: RequestHandler<{ id: string }> = async (req, res) => {
  const includeBlocked = req.query.include_blocked === 'true';
  res.json(await catalogService.getRestaurantDetail(res.locals.user, req.params.id, includeBlocked));
};
export const menu: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await catalogService.menu(res.locals.user, req.params.id));
};
