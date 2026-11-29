/**
 * Sample Data Repository for Conversion Tools
 * Contains example inputs for all tool/option combinations
 */

const sampleData = {
  "IP Address Converter": `192.168.32.100
192.168.32.101
192.168.32.102
192.168.32.100 192.168.32.101 192.168.32.102
192.168.32.103,192.168.32.104,192.168.32.105`,

  "Hash Converter": `098f6bcd4621d373cade4e832627b4f6
a94a8fe5ccb19ba61c4c0873d391e987982fbbd3
9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
5f4dcc3b5aa765d61d8327deb882cf99,aaf4c61ddcc5e8a2dabede0f3b482cd9aea9434d,2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824
e10adc3949ba59abbe56e057f20f883e 7c4a8d09ca3762af61e59520943dc26494f8941b 8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92`,

  "URL Converter": `example.com
sub.domain.org
https://test.site/path
example.com sub.domain.org https://test.site/path
example.com,sub.domain.org,https://test.site/path`,

  "IPs, Hashs, URLs and Domains together Converter": `192.168.1.1
8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92
example.com
192.168.1.1 8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92 example.com
192.168.1.1,8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92,example.com`,
  
  // These tools have distinct options, so they are nested differently
  "Email Header Data Extractor": {
    "IP Addresses": `Delivered-To: testemail@gmail.com
Received: by 2002:a05:6214:3911:b0:6f8:c025:4d5 with SMTP id nh17csp99878qvb;
        Wed, 18 Jun 2025 23:07:16 -0700 (PDT)
X-Google-Smtp-Source: AGHT+IFlDjYtw0MfLA7pRm3bldLD2hXOXJXusikyN9p7kqfJC++X1cKFVFQ8s7WQ77l00pyCfflK
X-Received: by 2002:a05:6214:238e:b0:6fb:61c3:11e0 with SMTP id 6a1803df08f44-6fcffa0b094mr11203746d6.5.1750313235880;
        Wed, 18 Jun 2025 23:07:15 -0700 (PDT)
ARC-Seal: i=1; a=rsa-sha256; t=1750313235; cv=none;
        d=google.com; s=arc-20240605;
        b=LT4d+a7FDN7UqwslLlDwjdCcpb73x8HhMjdioO2CsVNPtia8RYQDd6Y4WcxSbJzanh
         5M4Oq+t1/X+T2tzgsSZMc12VT2sdkPwsqbAxb84tvbBfiWwBFsy526r3iWvl/Atfymxn
         CC8qf2DMrQyP7EeP8FrnP2zpIH6Sy/cZZ97df0tU+KW3jT4RsexStba76Io1G0cWI3VD
         JUYcvgc9bxuTtZTpDuM03KYfpWm3oJAoicqPaBqd+PI15g/1txknHXdSYb+jeOc3T9fa
         PwV6JWRKqwF28dTnVfFZJWd/WWLhHAuYehUz6lTG2o6PZONccKcxtTyKK9nVOVTFVvgd
         LAvg==
ARC-Message-Signature: i=1; a=rsa-sha256; c=relaxed/relaxed; d=google.com; s=arc-20240605;
        h=feedback-id:date:message-id:list-unsubscribe-post:list-unsubscribe
         :reply-to:subject:to:from:mime-version:dkim-signature:dkim-signature;
        bh=qf+F/G8P+8Ob99qc3JkqqtGSrMHqGhEmuqGHXXj1jPY=;
        fh=/fw9LgVrQUtuYWE73CqqmagA68KDy3/Gzh1lUZjmwRA=;
        b=RMXzJNgI0kRTi4kTl2GQnmq+Z5Qx0ZQuKOJ1ilLyZkUUB2BxfCbKWJA4J/5fIQgzir
         IdEGK13TDZ3HhjHvq8JQMxNyvvzt0kn16kOI7GaNJTRTcNTMtoA257M010Y/jESNAhPL
         xxYpArFpFP6xzRIOjyE0SZRFJ4n5a0RhiJB9oU3t0Tb7GFz3c5rITk3ajpVcz5S8d7dk
         0JKMSYm+RbraOGElLG+7gFpl7B6b1FcBzQf6vu4BVYehK4H4uFzZruWlQN5ifEfaNL0c
         NYckPksX0cpiZnn0VxS0lOdW0XyzedZNB2d83LCgToqMWlN7jvzPAm4zcfDqzsMfGcz4
         cpTQ==;
        dara=google.com
ARC-Authentication-Results: i=1; mx.google.com;
       dkim=pass header.i=@duolingo.com header.s=z2siladccppab2blf4gqktt7lzybz4hy header.b=h8tMaR8w;
       dkim=pass header.i=@amazonses.com header.s=6gbrjpgwjskckoa6a5zn6fwqkn67xbtw header.b=R49UOrUN;
       spf=pass (google.com: domain of 0100019786cc745e-db62599a-bd05-4999-8203-1176aa94823d-000000@bounces.duolingo.com designates 54.240.69.7 as permitted sender) smtp.mailfrom=0100019786cc745e-db62599a-bd05-4999-8203-1176aa94823d-000000@bounces.duolingo.com;
       dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=duolingo.com
Return-Path: <0100019786cc745e-db62599a-bd05-4999-8203-1176aa94823d-000000@bounces.duolingo.com>
Received: from a69-7.smtp-out.amazonses.com (a69-7.smtp-out.amazonses.com. [54.240.69.7])
        by mx.google.com with ESMTPS id 6a1803df08f44-6fd014fbadesi7708876d6.39.2025.06.18.23.07.15
        for <testemail@gmail.com>
        (version=TLS1_3 cipher=TLS_AES_128_GCM_SHA256 bits=128/128);
        Wed, 18 Jun 2025 23:07:15 -0700 (PDT)
Received-SPF: pass (google.com: domain of 0100019786cc745e-db62599a-bd05-4999-8203-1176aa94823d-000000@bounces.duolingo.com designates 54.240.69.7 as permitted sender) client-ip=54.240.69.7;
Authentication-Results: mx.google.com;
       dkim=pass header.i=@duolingo.com header.s=z2siladccppab2blf4gqktt7lzybz4hy header.b=h8tMaR8w;
       dkim=pass header.i=@amazonses.com header.s=6gbrjpgwjskckoa6a5zn6fwqkn67xbtw header.b=R49UOrUN;
       spf=pass (google.com: domain of 0100019786cc745e-db62599a-bd05-4999-8203-1176aa94823d-000000@bounces.duolingo.com designates 54.240.69.7 as permitted sender) smtp.mailfrom=0100019786cc745e-db62599a-bd05-4999-8203-1176aa94823d-000000@bounces.duolingo.com;
       dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=duolingo.com
DKIM-Signature: v=1; a=rsa-sha256; q=dns/txt; c=relaxed/simple; s=z2siladccppab2blf4gqktt7lzybz4hy; d=duolingo.com; t=1750313235; h=Content-Type:MIME-Version:From:To:Subject:Reply-to:List-Unsubscribe:List-Unsubscribe-Post:Message-ID:Date; bh=qf+F/G8P+8Ob99qc3JkqqtGSrMHqGhEmuqGHXXj1jPY=; b=h8tMaR8w2UqVtwqYTSAjvf3c+MJEYSjMxAJgriyajb5oblyNdTy8rxsqqkEaxbFT CwZdj7I6RLwJPTN9SqrRcXwPGsas2+84huZtPfezcBl4ht5Y7eFdpWFg/89eYsSAi9I jQRQtWcrvY+TEFisN3zRUBqva/CuHrUM50WcGjiI=
DKIM-Signature: v=1; a=rsa-sha256; q=dns/txt; c=relaxed/simple; s=6gbrjpgwjskckoa6a5zn6fwqkn67xbtw; d=amazonses.com; t=1750313235; h=Content-Type:MIME-Version:From:To:Subject:Reply-to:List-Unsubscribe:List-Unsubscribe-Post:Message-ID:Date:Feedback-ID; bh=qf+F/G8P+8Ob99qc3JkqqtGSrMHqGhEmuqGHXXj1jPY=; b=R49UOrUN2kRnsmHJiO4aLI2YMR73+0J7XPylCiGo3ubZIUDIdKMuXlOsdz6TFsxD WvD9D0s81DKP4GH/w6rpegqwVKhCuujoZwztNst6sGz3oUNJNnSUjEWeZDz67qpIezQ 8D5D6qRuA/gCPadp+vSqSEY2VXng4KkqnyC6ZuW8=
Content-Type: multipart/alternative; boundary="===============2253440163892674755=="
MIME-Version: 1.0
From: Duolingo <hello@duolingo.com>
To: testemail@gmail.com
Subject: Don’t give up on learning new language!
Reply-to: Duolingo <no-reply@duolingo.com>
List-Unsubscribe: <https://www.duolingo.com/unsubscribe?type=notify_practice&email_type=resurrection_d90&email=e7679e07f64bb946eafb1e9d57e4e8446f88cd00ImNob2NvbGF0ZWJveWRpbGVlcEBnbWFpbC5jb20i&target=unsubscribe&utm_content=unsubscribe&utm_source=comeback&utm_medium=email&utm_campaign=resurrection_d90>
List-Unsubscribe-Post: List-Unsubscribe=One-Click
Message-ID: <0100019786cc745e-db62599a-bd05-4999-8203-1176aa94823d-000000@email.amazonses.com>
Date: Thu, 19 Jun 2025 06:07:15 +0000
Feedback-ID: ::1.us-east-1.RpxhJRmOpL41XzJPFX+GBBQj4+ioASSIVb8HK9KAN9A=:AmazonSES
X-SES-Outgoing: 2025.06.19-54.240.69.7

--===============2253440163892674755==
Content-Type: text/plain; charset="utf-8"
MIME-Version: 1.0
Content-Transfer-Encoding: base64

CgpEdW8gYmVsaWV2ZXMgaW4geW91LCBESyBTVEFSSyEKPT09PT09PT09PT09PT09PQoKWW91IHRv
b2sgc29tZSB0aW1lIG9mZiBmcm9tIFJ1c3NpYW4gcHJhY3RpY2UsIGFuZCB0aGF04oCZcyBva2F5

--===============2253440163892674755==
Content-Type: text/html; charset="utf-8"
MIME-Version: 1.0
Content-Transfer-Encoding: base64

PCFET0NUWVBFIGh0bWw+CjxodG1sPjxoZWFkPgo8dGl0bGU+RHVvbGluZ288L3RpdGxlPgo8bWV0

54.240.69.7

--===============2253440163892674755==--`,
    "Domain Names": `Delivered-To: testemail@gmail.com
Received: by 2002:a05:6214:3911:b0:6f8:c025:4d5 with SMTP id nh17csp99878qvb;
        Wed, 18 Jun 2025 23:07:16 -0700 (PDT)
X-Google-Smtp-Source: AGHT+IFlDjYtw0MfLA7pRm3bldLD2hXOXJXusikyN9p7kqfJC++X1cKFVFQ8s7WQ77l00pyCfflK
X-Received: by 2002:a05:6214:238e:b0:6fb:61c3:11e0 with SMTP id 6a1803df08f44-6fcffa0b094mr11203746d6.5.1750313235880;
        Wed, 18 Jun 2025 23:07:15 -0700 (PDT)
ARC-Seal: i=1; a=rsa-sha256; t=1750313235; cv=none;
        d=google.com; s=arc-20240605;
        b=LT4d+a7FDN7UqwslLlDwjdCcpb73x8HhMjdioO2CsVNPtia8RYQDd6Y4WcxSbJzanh
         5M4Oq+t1/X+T2tzgsSZMc12VT2sdkPwsqbAxb84tvbBfiWwBFsy526r3iWvl/Atfymxn
         CC8qf2DMrQyP7EeP8FrnP2zpIH6Sy/cZZ97df0tU+KW3jT4RsexStba76Io1G0cWI3VD
         JUYcvgc9bxuTtZTpDuM03KYfpWm3oJAoicqPaBqd+PI15g/1txknHXdSYb+jeOc3T9fa
         PwV6JWRKqwF28dTnVfFZJWd/WWLhHAuYehUz6lTG2o6PZONccKcxtTyKK9nVOVTFVvgd
         LAvg==
ARC-Message-Signature: i=1; a=rsa-sha256; c=relaxed/relaxed; d=google.com; s=arc-20240605;
        h=feedback-id:date:message-id:list-unsubscribe-post:list-unsubscribe
         :reply-to:subject:to:from:mime-version:dkim-signature:dkim-signature;
        bh=qf+F/G8P+8Ob99qc3JkqqtGSrMHqGhEmuqGHXXj1jPY=;
        fh=/fw9LgVrQUtuYWE73CqqmagA68KDy3/Gzh1lUZjmwRA=;
        b=RMXzJNgI0kRTi4kTl2GQnmq+Z5Qx0ZQuKOJ1ilLyZkUUB2BxfCbKWJA4J/5fIQgzir
         IdEGK13TDZ3HhjHvq8JQMxNyvvzt0kn16kOI7GaNJTRTcNTMtoA257M010Y/jESNAhPL
         xxYpArFpFP6xzRIOjyE0SZRFJ4n5a0RhiJB9oU3t0Tb7GFz3c5rITk3ajpVcz5S8d7dk
         0JKMSYm+RbraOGElLG+7gFpl7B6b1FcBzQf6vu4BVYehK4H4uFzZruWlQN5ifEfaNL0c
         NYckPksX0cpiZnn0VxS0lOdW0XyzedZNB2d83LCgToqMWlN7jvzPAm4zcfDqzsMfGcz4
         cpTQ==;
        dara=google.com
ARC-Authentication-Results: i=1; mx.google.com;
       dkim=pass header.i=@duolingo.com header.s=z2siladccppab2blf4gqktt7lzybz4hy header.b=h8tMaR8w;
       dkim=pass header.i=@amazonses.com header.s=6gbrjpgwjskckoa6a5zn6fwqkn67xbtw header.b=R49UOrUN;
       spf=pass (google.com: domain of 0100019786cc745e-db62599a-bd05-4999-8203-1176aa94823d-000000@bounces.duolingo.com designates 54.240.69.7 as permitted sender) smtp.mailfrom=0100019786cc745e-db62599a-bd05-4999-8203-1176aa94823d-000000@bounces.duolingo.com;
       dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=duolingo.com
Return-Path: <0100019786cc745e-db62599a-bd05-4999-8203-1176aa94823d-000000@bounces.duolingo.com>
Received: from a69-7.smtp-out.amazonses.com (a69-7.smtp-out.amazonses.com. [54.240.69.7])
        by mx.google.com with ESMTPS id 6a1803df08f44-6fd014fbadesi7708876d6.39.2025.06.18.23.07.15
        for <testemail@gmail.com>
        (version=TLS1_3 cipher=TLS_AES_128_GCM_SHA256 bits=128/128);
        Wed, 18 Jun 2025 23:07:15 -0700 (PDT)
Received-SPF: pass (google.com: domain of 0100019786cc745e-db62599a-bd05-4999-8203-1176aa94823d-000000@bounces.duolingo.com designates 54.240.69.7 as permitted sender) client-ip=54.240.69.7;
Authentication-Results: mx.google.com;
       dkim=pass header.i=@duolingo.com header.s=z2siladccppab2blf4gqktt7lzybz4hy header.b=h8tMaR8w;
       dkim=pass header.i=@amazonses.com header.s=6gbrjpgwjskckoa6a5zn6fwqkn67xbtw header.b=R49UOrUN;
       spf=pass (google.com: domain of 0100019786cc745e-db62599a-bd05-4999-8203-1176aa94823d-000000@bounces.duolingo.com designates 54.240.69.7 as permitted sender) smtp.mailfrom=0100019786cc745e-db62599a-bd05-4999-8203-1176aa94823d-000000@bounces.duolingo.com;
       dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=duolingo.com
DKIM-Signature: v=1; a=rsa-sha256; q=dns/txt; c=relaxed/simple; s=z2siladccppab2blf4gqktt7lzybz4hy; d=duolingo.com; t=1750313235; h=Content-Type:MIME-Version:From:To:Subject:Reply-to:List-Unsubscribe:List-Unsubscribe-Post:Message-ID:Date; bh=qf+F/G8P+8Ob99qc3JkqqtGSrMHqGhEmuqGHXXj1jPY=; b=h8tMaR8w2UqVtwqYTSAjvf3c+MJEYSjMxAJgriyajb5oblyNdTy8rxsqqkEaxbFT CwZdj7I6RLwJPTN9SqrRcXwPGsas2+84huZtPfezcBl4ht5Y7eFdpWFg/89eYsSAi9I jQRQtWcrvY+TEFisN3zRUBqva/CuHrUM50WcGjiI=
DKIM-Signature: v=1; a=rsa-sha256; q=dns/txt; c=relaxed/simple; s=6gbrjpgwjskckoa6a5zn6fwqkn67xbtw; d=amazonses.com; t=1750313235; h=Content-Type:MIME-Version:From:To:Subject:Reply-to:List-Unsubscribe:List-Unsubscribe-Post:Message-ID:Date:Feedback-ID; bh=qf+F/G8P+8Ob99qc3JkqqtGSrMHqGhEmuqGHXXj1jPY=; b=R49UOrUN2kRnsmHJiO4aLI2YMR73+0J7XPylCiGo3ubZIUDIdKMuXlOsdz6TFsxD WvD9D0s81DKP4GH/w6rpegqwVKhCuujoZwztNst6sGz3oUNJNnSUjEWeZDz67qpIezQ 8D5D6qRuA/gCPadp+vSqSEY2VXng4KkqnyC6ZuW8=
Content-Type: multipart/alternative; boundary="===============2253440163892674755=="
MIME-Version: 1.0
From: Duolingo <hello@duolingo.com>
To: testemail@gmail.com
Subject: Don’t give up on learning new language!
Reply-to: Duolingo <no-reply@duolingo.com>
List-Unsubscribe: <https://www.duolingo.com/unsubscribe?type=notify_practice&email_type=resurrection_d90&email=e7679e07f64bb946eafb1e9d57e4e8446f88cd00ImNob2NvbGF0ZWJveWRpbGVlcEBnbWFpbC5jb20i&target=unsubscribe&utm_content=unsubscribe&utm_source=comeback&utm_medium=email&utm_campaign=resurrection_d90>
List-Unsubscribe-Post: List-Unsubscribe=One-Click
Message-ID: <0100019786cc745e-db62599a-bd05-4999-8203-1176aa94823d-000000@email.amazonses.com>
Date: Thu, 19 Jun 2025 06:07:15 +0000
Feedback-ID: ::1.us-east-1.RpxhJRmOpL41XzJPFX+GBBQj4+ioASSIVb8HK9KAN9A=:AmazonSES
X-SES-Outgoing: 2025.06.19-54.240.69.7

--===============2253440163892674755==
Content-Type: text/plain; charset="utf-8"
MIME-Version: 1.0
Content-Transfer-Encoding: base64

CgpEdW8gYmVsaWV2ZXMgaW4geW91LCBESyBTVEFSSyEKPT09PT09PT09PT09PT09PQoKWW91IHRv
b2sgc29tZSB0aW1lIG9mZiBmcm9tIFJ1c3NpYW4gcHJhY3RpY2UsIGFuZCB0aGF04oCZcyBva2F5

--===============2253440163892674755==
Content-Type: text/html; charset="utf-8"
MIME-Version: 1.0
Content-Transfer-Encoding: base64

PCFET0NUWVBFIGh0bWw+CjxodG1sPjxoZWFkPgo8dGl0bGU+RHVvbGluZ288L3RpdGxlPgo8bWV0

54.240.69.7
192.168.10.100

--===============2253440163892674755==--`
  },
  "Key Value Pair Extractor from Logs": {
    "XML Logs": `<log>
  <timestamp>2023-01-01T12:00:00Z</timestamp>
  <user>admin</user>
  <action>login</action>
</log>`,
    "Key Values Paired with \"=\"": `timestamp=2023-01-01T12:00:00Z user=admin action=login status=success`
  }
};

// Make available globally
window.sampleData = sampleData;