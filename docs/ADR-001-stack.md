# ADR-001 — Stack e Fundação (Fase 1)

- **Backend:** PHP CLI com Laravel (scaffold v12.x instalado em pps/api conforme ambiente local; contratos REST /api/v1 e arquitetura modular mantidos).
- **Banco de Dados:** PostgreSQL 16 (localhost:5433), com isolamento lógico + RLS planejado para Fase 2.
- **Cache / Filas:** Redis 7 (localhost:6380).
- **Storage:** MinIO S3-compatível (localhost:9000, console 9001).
- **Pré-requisito de ambiente:** ext-fileinfo habilitado no php.ini e Docker Desktop em execução.