import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/session";
import { href, type Lang } from "@/lib/i18n";
import { alternates, siteUrl } from "@/lib/site";

export async function generateMetadata({params}:{params:Promise<{lang:string}>}):Promise<Metadata>{
 const lang=(await params).lang as Lang;
 return {title:lang==="ar"?"المقالات ودليل التجارة الدولية":"B2B Trade Insights & Articles",description:lang==="ar"?"أدلة عملية للمصانع والموردين والمشترين حول التوريد والتصنيع والتجارة الدولية والتصدير.":"Practical guides for manufacturers, suppliers and buyers on sourcing, manufacturing, wholesale and international trade.",alternates:alternates(lang,"/blog"),openGraph:{type:"website",url:siteUrl+(lang==="ar"?"/ar/blog":"/blog")}};
}
export default async function BlogIndex({params}:{params:Promise<{lang:string}>}){
 const lang=(await params).lang as Lang;
 const {data:posts}=await db().from("blog_posts").select("id,slug,title_en,title_ar,excerpt_en,excerpt_ar,cover_image_url,published_at,author_name").eq("status","published").eq("noindex",false).lte("published_at",new Date().toISOString()).order("published_at",{ascending:false});
 const h=(slug:string)=>href(lang,"/blog/"+slug);
 return <section className="box"><header className="box-head"><h1>{lang==="ar"?"مقالات وأدلة توريدي":"Tawreedy Blog & Trade Guides"}</h1></header>
 <div className="grid">{(posts??[]).map(p=><article className="card" key={p.id}>
 {p.cover_image_url&&<Link href={h(p.slug)}><img className="thumbimg" src={p.cover_image_url} alt={lang==="ar"?p.title_ar:p.title_en}/></Link>}
 <Link className="name" href={h(p.slug)}><strong>{lang==="ar"?p.title_ar:p.title_en}</strong></Link>
 <p>{lang==="ar"?p.excerpt_ar:p.excerpt_en}</p><small className="muted">{p.author_name} · {p.published_at?new Date(p.published_at).toLocaleDateString(lang==="ar"?"ar":"en"):""}</small>
 </article>)}</div>{!posts?.length&&<p className="empty">{lang==="ar"?"لا توجد مقالات منشورة حالياً.":"No articles published yet."}</p>}</section>;
}
