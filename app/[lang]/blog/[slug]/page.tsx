import Link from "next/link";
import BlogContent from "@/components/BlogContent";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/session";
import { href, type Lang } from "@/lib/i18n";
import { alternates, jsonLd, siteUrl } from "@/lib/site";

async function getPost(slug:string){const {data}=await db().from("blog_posts").select("*,blog_categories(name_en,name_ar,slug)").eq("slug",slug).eq("status","published").eq("noindex",false).lte("published_at",new Date().toISOString()).maybeSingle();return data;}
export async function generateMetadata({params}:{params:Promise<{lang:string;slug:string}>}):Promise<Metadata>{
 const {lang,slug}=await params;const p=await getPost(slug);if(!p)return {};
 const ar=lang==="ar";const title=(ar?p.seo_title_ar:p.seo_title_en)||(ar?p.title_ar:p.title_en);const description=(ar?p.seo_description_ar:p.seo_description_en)||(ar?p.excerpt_ar:p.excerpt_en)||"";
 const canonical=p.canonical_url||href(lang,"/blog/"+slug);
 return {title,description,alternates:{canonical,languages:{en:href("en","/blog/"+slug),ar:href("ar","/blog/"+slug),"x-default":href("en","/blog/"+slug)}},robots:p.noindex?{index:false,follow:true}:undefined,openGraph:{type:"article",title,description,url:canonical,siteName:"Tawreedy",publishedTime:p.published_at,modifiedTime:p.updated_at,authors:[p.author_name],images:[p.og_image_url||p.cover_image_url||"/tawreedy-share.png"]},twitter:{card:"summary_large_image",title,description,images:[p.og_image_url||p.cover_image_url||"/tawreedy-share.png"]}};
}
export default async function BlogArticle({params}:{params:Promise<{lang:string;slug:string}>}){
 const {lang,slug}=await params;const p=await getPost(slug);if(!p)notFound();const ar=lang==="ar";const title=ar?p.title_ar:p.title_en;const description=(ar?p.seo_description_ar:p.seo_description_en)||(ar?p.excerpt_ar:p.excerpt_en)||"";
 const {data:related}=await db().from("blog_posts").select("id,slug,title_en,title_ar").eq("status","published").eq("noindex",false).neq("id",p.id).eq("category_id",p.category_id??"00000000-0000-0000-0000-000000000000").order("published_at",{ascending:false}).limit(4);
 const url=siteUrl+href(lang,"/blog/"+slug);
 const ld={"@context":"https://schema.org","@graph":[{"@type":"BlogPosting","@id":url+"#article","mainEntityOfPage":{"@type":"WebPage","@id":url},headline:title,description,image:p.og_image_url||p.cover_image_url||undefined,datePublished:p.published_at,dateModified:p.updated_at,author:{"@type":"Organization","name":p.author_name},publisher:{"@type":"Organization","name":"Tawreedy","url":siteUrl},inLanguage:lang},{"@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,name:ar?"الرئيسية":"Home",item:siteUrl+href(lang,"/")},{"@type":"ListItem","position":2,name:ar?"المقالات":"Blog",item:siteUrl+href(lang,"/blog")},{"@type":"ListItem","position":3,name:title,item:url}]}]};
 const content=ar?p.content_ar:p.content_en;
 return <><script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)}/><nav className="crumbs"><Link href={href(lang,"/")}>{ar?"الرئيسية":"Home"}</Link> / <Link href={href(lang,"/blog")}>{ar?"المقالات":"Blog"}</Link> / {title}</nav><article className="box prose">
 {p.cover_image_url&&<img src={p.cover_image_url} alt={title} style={{width:"100%",maxHeight:420,objectFit:"cover"}}/>}
 <div className="box-body"><h1>{title}</h1><p className="muted">{p.author_name} · {new Date(p.published_at).toLocaleDateString(ar?"ar":"en")}</p>
 {description&&<p><strong>{description}</strong></p>}
 <div className="blog-content" dir={ar?"rtl":"ltr"}>{content.split(/\n\s*\n/).filter(Boolean).map((paragraph:string,i:number)=><p key={i}>{paragraph.split("\n").map((line:string,j:number)=><span key={j}>{j>0&&<br/>}{line}</span>)}</p>)}</div>
 </div></article>
 {!!related?.length&&<section className="box"><header className="box-head"><h2>{ar?"مقالات ذات صلة":"Related articles"}</h2></header><ul className="rfq">{related.map(r=><li key={r.id}><Link href={href(lang,"/blog/"+r.slug)}>{ar?r.title_ar:r.title_en}</Link></li>)}</ul></section>}</>;
}
