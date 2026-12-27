import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      to?: string;
      subject?: string;
      message?: string;
      filename?: string;
      pdfBase64?: string;
    };

    const to = (body.to || '').trim();
    const subject = (body.subject || 'My current medication list').trim();
    const message = (body.message || 'Attached is my current medication list.').trim();
    const filename = (body.filename || 'MyMeds-Medication-List.pdf')
      .replace(/[^a-zA-Z0-9._-]/g, '_');
    const pdfBase64 = (body.pdfBase64 || '').trim();

    if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    if (!pdfBase64) {
      return NextResponse.json(
        { error: 'Missing PDF attachment.' },
        { status: 400 }
      );
    }

    // Limit attachment size (~2 MB decoded) and verify PDF header
    const decoded = Buffer.from(pdfBase64, 'base64');
    if (decoded.length > 2 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'PDF attachment is too large.' },
        { status: 400 }
      );
    }
    if (!decoded.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
      return NextResponse.json(
        { error: 'Invalid PDF file.' },
        { status: 400 }
      );
    }

    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (!resendKey) {
      return NextResponse.json(
        {
          sentDirectly: false,
          fallbackRequired: true,
          message:
            'Automatic email sending is not configured on this deployment yet (RESEND_API_KEY not set). Your PDF has been downloaded so you can attach it in your email app.',
        },
        { status: 200 }
      );
    }

    const from =
      process.env.RESEND_FROM_EMAIL?.trim() || 'MyMeds <onboarding@resend.dev>';

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        text: message,
        attachments: [
          {
            filename,
            content: pdfBase64,
          },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error('Resend API error:', res.status, errText);
      return NextResponse.json(
        {
          sentDirectly: false,
          fallbackRequired: true,
          message:
            'Could not send automatically through the email service. Your PDF has been downloaded so you can attach it in your email app.',
        },
        { status: 200 }
      );
    }

    return NextResponse.json({ sentDirectly: true, to });
  } catch (err) {
    console.error('Send medicine list error:', err);
    return NextResponse.json(
      { error: 'Unable to send email right now.' },
      { status: 500 }
    );
  }
}
