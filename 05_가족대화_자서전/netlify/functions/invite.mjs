import { getStore } from '@netlify/blobs';
import crypto from 'node:crypto';

const MAX_PAYLOAD_BYTES = 700 * 1024; /* 최대 700KB (10초 안부 음성 + 소형 프로필 사진 + 질문 5개) */
const EXPIRE_DAYS = 30;

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

function getInviteStore(context) {
  const isProd = context && context.deploy && context.deploy.context === 'production';
  return getStore(isProd ? 'kgab-family-invites' : 'kgab-family-invites-preview');
}

export default async (req, context) => {
  const store = getInviteStore(context);

  if (req.method === 'POST') {
    let rawText = '';
    try {
      rawText = await req.text();
    } catch (e) {
      return jsonResponse({ error: '요청 본문을 읽지 못했습니다.' }, 400);
    }

    if (!rawText || rawText.length > MAX_PAYLOAD_BYTES) {
      return jsonResponse({ error: '안부 음성 용량이 너무 큽니다. 10초 이내로 녹음해 주세요.' }, 413);
    }

    let body = null;
    try {
      body = JSON.parse(rawText);
    } catch (e) {
      return jsonResponse({ error: '올바른 요청 형식이 아닙니다.' }, 400);
    }

    const partnerName = String(body.partnerName || '').trim().slice(0, 24);
    const authorName = String(body.authorName || '').trim().slice(0, 24);
    const role = String(body.role || 'child').trim();
    const week = parseInt(body.week, 10) || 1;
    const rawQuestions = Array.isArray(body.questions) ? body.questions : [];
    const questions = rawQuestions
      .map((q) => String(q || '').replace(/\s+/g, ' ').trim().slice(0, 180))
      .filter(Boolean)
      .slice(0, 5);

    if (!partnerName || !authorName) {
      return jsonResponse({ error: '보내는 분과 받으실 분 호칭을 입력해 주세요.' }, 400);
    }

    const voiceDataUrl = typeof body.voiceDataUrl === 'string' && body.voiceDataUrl.indexOf('data:audio/') === 0
      ? body.voiceDataUrl
      : '';
    const avatarDataUrl = typeof body.avatarDataUrl === 'string' && body.avatarDataUrl.indexOf('data:image/') === 0
      ? body.avatarDataUrl
      : '';

    const id = crypto.randomBytes(6).toString('base64url');
    const now = Date.now();
    const expiresAt = now + EXPIRE_DAYS * 24 * 60 * 60 * 1000;

    const record = {
      id,
      partnerName,
      authorName,
      role,
      week,
      questions,
      voiceDataUrl,
      avatarDataUrl,
      createdAt: now,
      expiresAt
    };

    try {
      await store.setJSON(id, record, {
        metadata: {
          createdAt: String(now),
          expiresAt: String(expiresAt)
        }
      });
    } catch (e) {
      return jsonResponse({ error: '임시 보관함 저장에 실패했습니다.' }, 500);
    }

    return jsonResponse({ id, expiresAt }, 201);
  }

  if (req.method === 'GET') {
    const url = new URL(req.url);
    const id = String(url.searchParams.get('id') || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!id) {
      return jsonResponse({ error: '초대 번호가 필요합니다.' }, 400);
    }

    try {
      const record = await store.get(id, { type: 'json' });
      if (!record) {
        return jsonResponse({ error: '초대 내용을 찾을 수 없거나 보관 기간(30일)이 지났습니다.' }, 404);
      }
      if (record.expiresAt && Date.now() > record.expiresAt) {
        await store.delete(id);
        return jsonResponse({ error: '30일 보관 기간이 지나 자동으로 안전 삭제되었습니다.' }, 410);
      }
      return jsonResponse(record, 200);
    } catch (e) {
      return jsonResponse({ error: '초대 내용을 불러오는 중 문제가 생겼습니다.' }, 500);
    }
  }

  return jsonResponse({ error: '지원하지 않는 요청 방식입니다.' }, 405);
};

export const config = {
  path: '/api/invite'
};
