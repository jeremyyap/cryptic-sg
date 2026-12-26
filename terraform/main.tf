terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.4"
    }
  }

  backend "s3" {
    bucket       = "terraform.jeremyy.dev"
    key          = "cryptic/terraform.tfstate"
    region       = "ap-southeast-1"
    use_lockfile = true
  }
}

provider "aws" {
  region = "ap-southeast-1"
}

# CloudFront's certificates have to be in us-east-1.
provider "aws" {
  alias  = "us-east-1"
  region = "us-east-1"
}

variable "domain" {
  description = "The site's domain. Its DNS records are in jeremyyap/jeremyyap.github.io."
  type        = string
  default     = "cryptic.jeremyy.dev"
}

variable "EDITOR_ADMINS" {
  description = "Auth0 user IDs (sub) allowed to use the editor, comma-separated. Empty means nobody."
  type        = string
  default     = ""
  sensitive   = true
}

variable "TELEGRAM_BOT_TOKEN" {
  description = "The bot that posts new clues."
  type        = string
  default     = ""
  sensitive   = true
}

variable "TELEGRAM_CHAT_ID" {
  description = "The Telegram chat told about each new clue. Empty means none."
  type        = string
  default     = ""
  sensitive   = true
}

locals {
  site_url = "https://${var.domain}"

  # Still Xword SG's Auth0 API, until this site has its own (src/config.ts).
  auth0_audience      = "https://api.xword.jeremyy.dev"
  auth0_tenant_domain = "dev-wzadxrbi8nvn8iuk.us.auth0.com"
  # Tokens name the domain that the player logged in through.
  auth0_issuers = [
    "https://login.jeremyy.dev/",
    "https://${local.auth0_tenant_domain}/",
  ]

  mime_types = {
    "html"  = "text/html"
    "css"   = "text/css"
    "js"    = "text/javascript"
    "json"  = "application/json"
    "woff2" = "font/woff2"
    "svg"   = "image/svg+xml"
    "png"   = "image/png"
    "ico"   = "image/x-icon"
  }
}
