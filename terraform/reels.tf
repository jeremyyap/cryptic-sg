# --- Instagram reels -------------------------------------------------------------
# .github/workflows/reel.yml posts each day's reel. It signs in with this role,
# which can only read the reels' music from the queue, put reels where
# Instagram can fetch them, at /reels/, and read and renew the Instagram token. The workflow runs in the "instagram"
# environment, the only one that can assume it.

locals {
  # GitHub's name for this repository, with IDs (jeremyyap/xword-sg,
  # terraform/cryptic_github.tf).
  github_subject = "repo:jeremyyap@4056819/cryptic-sg@1512531162"
  # Made by hand (README), so that the token is never in Terraform's state.
  instagram_token_parameter = "/cryptic/instagram-token"
}

data "aws_caller_identity" "current" {}

# Made in jeremyyap/xword-sg (terraform/github.tf).
data "aws_iam_openid_connect_provider" "github" {
  url = "https://token.actions.githubusercontent.com"
}

resource "aws_iam_role" "github_reels" {
  name                 = "cryptic_github_reels"
  max_session_duration = 3600
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRoleWithWebIdentity"
      Principal = { Federated = data.aws_iam_openid_connect_provider.github.arn }
      Condition = {
        StringEquals = {
          "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
          "token.actions.githubusercontent.com:sub" = "${local.github_subject}:environment:instagram"
        }
      }
    }]
  })
}

resource "aws_iam_role_policy" "github_reels" {
  name = "cryptic_github_reels"
  role = aws_iam_role.github_reels.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = "s3:PutObject"
        Resource = "${aws_s3_bucket.site.arn}/reels/*"
      },
      {
        # The tracks can't be in git (README, "Music").
        Effect    = "Allow"
        Action    = "s3:ListBucket"
        Resource  = aws_s3_bucket.queue.arn
        Condition = { StringLike = { "s3:prefix" = "music/*" } }
      },
      {
        Effect   = "Allow"
        Action   = "s3:GetObject"
        Resource = "${aws_s3_bucket.queue.arn}/music/*"
      },
      {
        # SSM's own key encrypts it, which any role here may use through SSM.
        Effect   = "Allow"
        Action   = ["ssm:GetParameter", "ssm:PutParameter"]
        Resource = "arn:aws:ssm:ap-southeast-1:${data.aws_caller_identity.current.account_id}:parameter${local.instagram_token_parameter}"
      },
    ]
  })
}

# Instagram fetches a reel once, when it's posted, so none is kept long.
resource "aws_s3_bucket_lifecycle_configuration" "site" {
  bucket = aws_s3_bucket.site.id

  rule {
    id     = "reels"
    status = "Enabled"
    filter {
      prefix = "reels/"
    }
    expiration {
      days = 7
    }
  }
}
