# API no Fly, Postgres no Supabase, painel na Vercel

A API (Hono) roda no Fly com Postgres num projeto Supabase novo, como o tone-server já operava; o painel é um app Next.js + Tailwind separado, na Vercel, com Supabase Auth e dados só pela API; loader e Widget são arquivos estáticos atrás de CDN. Em outubro a preferência era AWS (créditos) e o widget tinha ADR para Lambda + CloudFront; voltamos ao Fly por ser o que já funciona em produção (migrations no release, sem cold start na Recomendação) e para não gastar o MVP em Terraform.
