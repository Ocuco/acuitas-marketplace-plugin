/*
 * Copyright 2026 Ocuco Ltd
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import express, { Router, Request, Response } from 'express';
import axios from 'axios';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/auth.js';
import { claimMarketplaceSession } from '../services/marketplaceSession.js';

const router = Router();

// The content types the Marketplace API accepts for a filed document, and its size limit.
const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_BYTES = 8 * 1024 * 1024;

const GUID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

interface AcuitasUploadResponse {
  data: { id: string };
}

const error = (res: Response, statusCode: number, message: string) =>
  res.status(statusCode).json({ error: { message, statusCode, timestamp: new Date().toISOString() } });

/**
 * POST /api/patients/:id/documents?notes=...
 * Files a document (the raw request body: a PDF, JPEG or PNG, with that Content-Type) against the patient
 * through the Marketplace API's `POST /api/v1/imaging/patients/{patientId}/documents`.
 *
 * The token must be a PST naming the patient (subject type PATIENT-DETAILS, subject id the patient's id), and
 * the plugin needs the patient-images write scope. The response carries the new document's id. The widget
 * then calls the host's onRequestRefresh so the Medical Images list shows the document.
 *
 * The body is taken raw rather than as multipart so this sample needs no upload library. The route rebuilds
 * the multipart/form-data request the Marketplace API expects.
 */
router.post(
  '/patients/:id/documents',
  authMiddleware,
  express.raw({ type: ACCEPTED_TYPES, limit: MAX_BYTES }),
  async (req: Request<{ id: string }>, res: Response) => {
    const { id } = req.params;
    const { token } = req as AuthenticatedRequest<{ id: string }>;

    // Validate the identifier to prevent upstream path injection / SSRF.
    if (!id || !GUID.test(id)) return error(res, 400, 'A valid patient identifier is required');

    const contentType = req.headers['content-type']?.split(';')[0].trim() ?? '';
    if (!ACCEPTED_TYPES.includes(contentType) || !Buffer.isBuffer(req.body) || req.body.length === 0) {
      return error(res, 400, `Send the document as the request body with one of: ${ACCEPTED_TYPES.join(', ')}`);
    }

    const notes = typeof req.query.notes === 'string' ? req.query.notes : undefined;

    try {
      if (!(await claimMarketplaceSession(token))) {
        return error(res, 401, 'Marketplace API status: Unauthorized access');
      }

      const form = new FormData();
      form.append('file', new Blob([Uint8Array.from(req.body as Buffer)], { type: contentType }), 'document');
      if (notes) form.append('notes', notes);

      const acuitasApiUrl = process.env.MARKETPLACE_API_BASE_URL || 'https://euint.oh.ocuco.com';
      const response = await axios.post<AcuitasUploadResponse>(
        `${acuitasApiUrl}/api/v1/imaging/patients/${id}/documents`,
        form,
        { headers: { pst: token }, timeout: 30000 },
      );

      console.log(`Filed document ${response.data.data.id} for patient ${id}`);
      res.json({ success: true, data: response.data.data, timestamp: new Date().toISOString() });
    } catch (apiError: any) {
      console.error('Acuitas API error:', apiError.message);

      if (apiError.response) {
        const statusCode = apiError.response.status;
        const body = apiError.response.data;
        const message = typeof body === 'string' && body ? body : body?.message || 'Error filing the document';
        return error(res, statusCode, message);
      }

      return error(res, 502, 'Could not reach the Marketplace API');
    }
  },
);

export { router as documentRouter };
