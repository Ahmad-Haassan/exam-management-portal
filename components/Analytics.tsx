"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";

/**
 * Product analytics are opt-in and run ONLY on public/marketing and dashboard
 * landing pages. Exam pages, results, disputes and verification pages are
 * excluded so no answers, names, scores or emails can be sent to a third party.
 */
const ALLOWED_PATHS = new Set(["/", "/login", "/register", "/candidate", "/examiner", "/admin"]);

export function Analytics() {
  const pathname = usePathname();
  const clarityId = process.env.NEXT_PUBLIC_CLARITY_ID;
  const ga4Id = process.env.NEXT_PUBLIC_GA4_ID;

  if (!ALLOWED_PATHS.has(pathname ?? "/")) return null;

  return (
    <>
      {clarityId && (
        <Script id="secure-exam-clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){
  c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
  t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
  y=l.getElementsByTagName(r)[0];if(y&&y.parentNode)y.parentNode.insertBefore(t,y);
})(window,document,"clarity","script","${clarityId}");`}
        </Script>
      )}
      {ga4Id && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga4Id}`} strategy="afterInteractive" />
          <Script id="secure-exam-ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];
function gtag(){window.dataLayer.push(arguments);}
window.gtag=gtag;
gtag('js',new Date());
gtag('config','${ga4Id}',{anonymize_ip:true,send_page_view:true});`}
          </Script>
        </>
      )}
    </>
  );
}
