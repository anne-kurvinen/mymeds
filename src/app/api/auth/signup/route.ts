import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createSessionForUser, hashPassword } from '@/lib/server/auth';
import { readDb, updateDb } from '@/lib/server/db';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters.' },
        { status: 400 }
      );
    }

    const db = readDb();
    if (db.users.some((u) => u.email === email)) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please sign in.' },
        { status: 409 }
      );
    }

    const newUser = {
      id: `usr-${crypto.randomBytes(8).toString('hex')}`,
      email,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    updateDb((d) => {
      d.users.push(newUser);
    });

    await createSessionForUser(newUser.id);

    return NextResponse.json(
      {
        user: {
          id: newUser.id,
          email: newUser.email,
          createdAt: newUser.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Signup error:', err);
    return NextResponse.json({ error: 'Unable to create account.' }, { status: 500 });
  }
}
