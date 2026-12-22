import { Router, Request, Response } from 'express';
import {
  BAR_ENROLLMENT_DOCS,
  getBarEnrollmentDocContent,
} from '../services/barEnrollmentDocsService';

const router = Router();

router.get('/docs', (_req: Request, res: Response) => {
  res.json({
    docs: BAR_ENROLLMENT_DOCS.map((doc) => ({
      slug: doc.slug,
      filename: doc.filename,
      contentType: doc.contentType,
      category: doc.category,
      downloadUrl: `/api/bar-enrollment/docs/${doc.slug}/download`,
    })),
  });
});

router.get('/docs/:slug/download', async (req: Request, res: Response) => {
  const { slug } = req.params;
  const result = await getBarEnrollmentDocContent(slug);
  if (!result) {
    res.status(404).json({ error: 'Document not found' });
    return;
  }

  res.setHeader('Content-Type', result.meta.contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${result.meta.filename}"`);
  res.setHeader('X-Document-Source', result.source);
  res.send(result.content);
});

export default router;
