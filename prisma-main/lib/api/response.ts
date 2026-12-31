import { NextResponse } from "next/server";

export interface ApiSuccessResponse<T> {
  ok: true;
  data: T;
}

export interface ApiErrorResponse {
  ok: false;
  error: {
    code: string;
    message: string;
  };
}

export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json<ApiSuccessResponse<T>>(
    { ok: true, data },
    { status }
  );
}

export function apiError(code: string, message: string, status = 400) {
  return NextResponse.json<ApiErrorResponse>(
    {
      ok: false,
      error: { code, message },
    },
    { status }
  );
}
