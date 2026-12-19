import { Request, Response, NextFunction } from 'express';
import { safeErrorMessage } from '../utils/redactError';

export const errorMiddleware = (err: Error, req: Request, res: Response, _next: NextFunction): void => {
  console.error(`[ERROR] ${req.method} ${req.path}:`, safeErrorMessage(err));

  const prismaCode = (err as { code?: string }).code;
  if (prismaCode === 'P2002') {
    res.status(409).json({ error: 'Resource already exists' });
    return;
  }

  if (prismaCode === 'P2025') {
    res.status(404).json({ error: 'Resource not found' });
    return;
  }

  res.status(500).json({ error: 'Internal server error' });
};
