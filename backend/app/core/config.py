# app/core/config.py

import os
from typing import List, Union
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field, field_validator

class Settings(BaseSettings):
    """
    Configurações da aplicação usando Pydantic BaseSettings.
    Carrega automaticamente de variáveis de ambiente ou arquivo .env
    """

    # Database
    DATABASE_URL: str = Field(..., description="URL de conexão PostgreSQL")

    # Security
    SECRET_KEY: str = Field(..., description="Chave secreta para JWT")
    ALGORITHM: str = Field(default="HS256", description="Algoritmo de criptografia JWT")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=60, ge=5, le=1440, description="Tempo de expiração do token (5-1440 min)")

    # CORS
    CORS_ORIGINS: Union[List[str], str] = Field(
        default=["*"],
        description="Origens permitidas para CORS (separadas por vírgula ou lista JSON)"
    )

    # Environment
    ENVIRONMENT: str = Field(default="development", description="Ambiente: development, staging ou production")
    DEBUG: bool = Field(default=True, description="Modo debug (desabilitar em produção)")

    # Rate Limiting - REMOVIDO (manter campos para retrocompatibilidade com .env antigos)
    RATE_LIMIT_ENABLED: bool = Field(default=False, description="[DEPRECATED] Rate limiting removido")
    RATE_LIMIT_PER_MINUTE: int = Field(default=100, description="[DEPRECATED] Não usado")

    # Logging
    LOG_LEVEL: str = Field(default="INFO", description="Nível de log: DEBUG, INFO, WARNING, ERROR")

    # Login com Microsoft (Entra ID), copiado do ChamadosHS (card #2985).
    # Os cinco vêm do registro do app no Entra (single tenant) e do domínio do
    # front. Qualquer um vazio = SSO desligado: a API sobe igual, o
    # `/auth/sso/status` diz `ativo: false` e o front esconde o botão.
    # `MS_CLIENT_SECRET` é credencial: só no painel, nunca versionado.
    # `MS_REDIRECT_URI` = `<URL pública da API>/auth/microsoft/callback`, igual
    # ao cadastrado no Entra; `FRONTEND_URL` = URL pública do front.
    MS_TENANT_ID: str = ""
    MS_CLIENT_ID: str = ""
    MS_CLIENT_SECRET: str = ""
    MS_REDIRECT_URI: str = ""
    FRONTEND_URL: str = ""

    @property
    def sso_ativo(self) -> bool:
        return all((
            self.MS_TENANT_ID, self.MS_CLIENT_ID, self.MS_CLIENT_SECRET,
            self.MS_REDIRECT_URI, self.FRONTEND_URL,
        ))

    @field_validator('CORS_ORIGINS', mode='before')
    @classmethod
    def parse_cors_origins(cls, v):
        """
        Converte string separada por vírgula em lista.
        Aceita: "url1,url2,url3" ou ["url1", "url2", "url3"] ou None
        """
        if v is None or v == "":
            return ["*"]
        if isinstance(v, str):
            # Remove espaços e divide por vírgula
            return [origin.strip() for origin in v.split(",") if origin.strip()]
        if isinstance(v, list):
            return v
        return ["*"]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )

# Instância global de configurações
settings = Settings()
