import {NextRequest,NextResponse} from "next/server";
export function middleware(request:NextRequest){
 const hasSession=Boolean(request.cookies.get("promo_ia_session")?.value);
 const path=request.nextUrl.pathname;
 if(path.startsWith("/api/"))return NextResponse.next();
 if(path==="/login"&&hasSession)return NextResponse.redirect(new URL("/",request.url));
 if(path!=="/login"&&!hasSession)return NextResponse.redirect(new URL("/login",request.url));
 return NextResponse.next();
}
export const config={matcher:["/((?!_next/static|_next/image|favicon.ico).*)"]};
