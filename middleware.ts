import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const secret = new TextEncoder().encode(process.env.JWT_SECRET);

export async function middleware(req: NextRequest) {
    const token = req.cookies.get("token")?.value;
    let user = null;

    if (token) {
        try {
            user = (await jwtVerify(token, secret)).payload;
        } catch { }
    }

    const { pathname } = req.nextUrl;

    if (pathname === "/" && !user) {
        return NextResponse.redirect(new URL("/login", req.url));
    }
    if (pathname === "/login" && user) {
        return NextResponse.redirect(new URL("/", req.url));
    }
    return NextResponse.next();
}

export const config = { matcher: ["/", "/login"] };