import type { Tool } from '../tool.js';
import search from './search-restaurants.js';
import menu from './get-menu.js';
import add from './add-to-cart.js';
import view from './view-cart.js';
import preview from './preview-order.js';
import place from './place-order.js';
import track from './track-order.js';
import cancel from './cancel-order.js';
import listOrders from './list-orders.js';
import reorder from './reorder.js';
import explainDishSafety from './explain-dish-safety.js';

// Register new tools here.
export const tools = [
  search,
  menu,
  add,
  view,
  preview,
  place,
  track,
  cancel,
  listOrders,
  reorder,
  explainDishSafety,
] as unknown as Tool[];
