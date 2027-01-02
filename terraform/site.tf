# --- Certificate ---------------------------------------------------------------

resource "aws_acm_certificate" "site" {
  domain_name       = var.domain
  validation_method = "DNS"
  provider          = aws.us-east-1

  lifecycle {
    create_before_destroy = true
  }
}

# Waits until the certificate is issued, once its record is in Cloudflare.
resource "aws_acm_certificate_validation" "site" {
  provider        = aws.us-east-1
  certificate_arn = aws_acm_certificate.site.arn
}

# --- Queue ---------------------------------------------------------------------

# Clues wait here as cryptics/YYYY-MM-DD.json until 8am on their date.
resource "aws_s3_bucket" "queue" {
  bucket = "queue.${var.domain}"
}

resource "aws_s3_bucket_public_access_block" "queue" {
  bucket                  = aws_s3_bucket.queue.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "queue" {
  bucket = aws_s3_bucket.queue.id
  versioning_configuration {
    status = "Enabled"
  }
}

# Overwritten or removed clues can be recovered for 30 days.
resource "aws_s3_bucket_lifecycle_configuration" "queue" {
  bucket     = aws_s3_bucket.queue.id
  depends_on = [aws_s3_bucket_versioning.queue]

  rule {
    id     = "clue-versions"
    status = "Enabled"
    filter {
      prefix = "cryptics/"
    }
    noncurrent_version_expiration {
      noncurrent_days = 30
    }
    expiration {
      expired_object_delete_marker = true
    }
  }
}

# --- Site ------------------------------------------------------------------------

# The site and published clues. Private: only CloudFront reads it (OAC).
resource "aws_s3_bucket" "site" {
  bucket = var.domain
}

resource "aws_s3_bucket_public_access_block" "site" {
  bucket                  = aws_s3_bucket.site.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

data "aws_iam_policy_document" "site" {
  statement {
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.site.arn}/*"]

    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.site.arn]
    }
  }
}

resource "aws_s3_bucket_policy" "site" {
  bucket = aws_s3_bucket.site.id
  policy = data.aws_iam_policy_document.site.json

  depends_on = [aws_s3_bucket_public_access_block.site]
}

resource "aws_s3_object" "dist" {
  for_each = toset([
    for file in fileset("../dist/", "**") : file if !startswith(file, "cryptics")
  ])
  key          = each.value
  bucket       = aws_s3_bucket.site.id
  source       = "../dist/${each.value}"
  etag         = filemd5("../dist/${each.value}")
  content_type = lookup(local.mime_types, regex("[^.]+$", each.value), "application/octet-stream")
  # Files in assets/ are named after their contents. The rest are checked
  # every minute, so a deploy needn't clear CloudFront's cache.
  cache_control = startswith(each.value, "assets/") ? "public, max-age=31536000, immutable" : "public, max-age=60"
}

resource "aws_cloudfront_origin_access_control" "site" {
  name                              = var.domain
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_cloudfront_function" "pages" {
  name    = "cryptic-pages"
  runtime = "cloudfront-js-2.0"
  comment = "Map /editor to its index.html"
  publish = true
  code    = file("${path.module}/functions/pages.js")
}

# The other daily game may load this site before the player opens it
# (DailySwitch in @jeremyyap/shared).
resource "aws_cloudfront_response_headers_policy" "preload" {
  name    = "cryptic-preload"
  comment = "Let the other daily game load this site ahead"

  custom_headers_config {
    items {
      header   = "Supports-Loading-Mode"
      value    = "credentialed-prerender"
      override = true
    }
  }

  cors_config {
    access_control_allow_credentials = false
    origin_override                  = true

    access_control_allow_headers {
      items = ["*"]
    }
    access_control_allow_methods {
      items = ["GET", "HEAD"]
    }
    access_control_allow_origins {
      items = ["https://xword.jeremyy.dev"]
    }
  }
}

resource "aws_cloudfront_distribution" "site" {
  origin {
    domain_name              = aws_s3_bucket.site.bucket_regional_domain_name
    origin_id                = "site"
    origin_access_control_id = aws_cloudfront_origin_access_control.site.id
  }

  origin {
    domain_name              = trimsuffix(trimprefix(aws_lambda_function_url.editor.function_url, "https://"), "/")
    origin_id                = "editor"
    origin_access_control_id = aws_cloudfront_origin_access_control.functions.id

    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }
  }

  origin {
    domain_name              = trimsuffix(trimprefix(aws_lambda_function_url.page.function_url, "https://"), "/")
    origin_id                = "page"
    origin_access_control_id = aws_cloudfront_origin_access_control.functions.id

    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }
  }

  origin {
    domain_name              = trimsuffix(trimprefix(aws_lambda_function_url.feedback.function_url, "https://"), "/")
    origin_id                = "feedback"
    origin_access_control_id = aws_cloudfront_origin_access_control.functions.id

    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }
  }

  origin {
    domain_name              = trimsuffix(trimprefix(aws_lambda_function_url.saves.function_url, "https://"), "/")
    origin_id                = "saves"
    origin_access_control_id = aws_cloudfront_origin_access_control.functions.id

    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }
  }

  enabled             = true
  is_ipv6_enabled     = true
  default_root_object = "index.html"

  aliases = [var.domain]

  default_cache_behavior {
    cache_policy_id        = "658327ea-f89d-4fab-a63d-7e88639e58f6" # CachingOptimized
    compress               = true
    cached_methods         = ["GET", "HEAD"]
    allowed_methods        = ["GET", "HEAD", "OPTIONS"]
    viewer_protocol_policy = "redirect-to-https"
    target_origin_id       = "site"

    response_headers_policy_id = aws_cloudfront_response_headers_policy.preload.id

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.pages.arn
    }
  }

  ordered_cache_behavior {
    path_pattern             = "/api/editor/*"
    target_origin_id         = "editor"
    viewer_protocol_policy   = "https-only"
    allowed_methods          = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
    cached_methods           = ["GET", "HEAD"]
    cache_policy_id          = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad" # CachingDisabled
    origin_request_policy_id = "b689b0a8-53d0-40ab-baf2-68738e2966ac" # AllViewerExceptHostHeader
  }

  ordered_cache_behavior {
    path_pattern             = "/api/feedback/*"
    target_origin_id         = "feedback"
    viewer_protocol_policy   = "https-only"
    allowed_methods          = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
    cached_methods           = ["GET", "HEAD"]
    cache_policy_id          = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad" # CachingDisabled
    origin_request_policy_id = "b689b0a8-53d0-40ab-baf2-68738e2966ac" # AllViewerExceptHostHeader

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.viewer_address.arn
    }
  }

  # Both /api/saves and /api/saves/ITEM.
  ordered_cache_behavior {
    path_pattern             = "/api/saves*"
    target_origin_id         = "saves"
    viewer_protocol_policy   = "https-only"
    allowed_methods          = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
    cached_methods           = ["GET", "HEAD"]
    cache_policy_id          = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad" # CachingDisabled
    origin_request_policy_id = "b689b0a8-53d0-40ab-baf2-68738e2966ac" # AllViewerExceptHostHeader
  }

  # A clue's own page, /YYYY-MM-DD, and its picture, /YYYY-MM-DD.png.
  ordered_cache_behavior {
    path_pattern           = "/20??-??-??*"
    target_origin_id       = "page"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true
    cache_policy_id        = "658327ea-f89d-4fab-a63d-7e88639e58f6" # CachingOptimized
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.site.certificate_arn
    minimum_protocol_version = "TLSv1.2_2021"
    ssl_support_method       = "sni-only"
  }

  restrictions {
    geo_restriction {
      locations        = []
      restriction_type = "none"
    }
  }
}
