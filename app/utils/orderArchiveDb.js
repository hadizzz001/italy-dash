// The archive of website orders (app/utils/orderArchive.js) on the live database. Server-only.
import prisma from '../libs/prismadb';
import { orderArchiveWith } from './orderArchive';
import { changeSingleStock, changeVariantStock } from './stockDb';

export const orderArchive = orderArchiveWith({
  raw: (command) => prisma.$runCommandRaw(command),
  single: changeSingleStock,
  variant: (id, color, size, qty) => changeVariantStock(id, color, size, qty),
});
