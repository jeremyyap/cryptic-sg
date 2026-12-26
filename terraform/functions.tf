# --- Functions -------------------------------------------------------------------

data "archive_file" "lambda" {
  type        = "zip"
  source_dir  = "${path.module}/../lambda"
  output_path = "${path.module}/lambda.zip"
  excludes    = ["test", "clue.d.mts", "tiles.d.mts"]
}

locals {
  # The access of the functions that handle the queue; both also list and read
  # every clue.
  queue_functions = {
    editor = [
      {
        # The queue bucket keeps removed clues for 30 days.
        Effect   = "Allow"
        Action   = ["s3:PutObject", "s3:DeleteObject"]
        Resource = "${aws_s3_bucket.queue.arn}/cryptics/*"
      },
      {
        # Published clues can be edited but not removed; the site's own files
        # are out of reach.
        Effect   = "Allow"
        Action   = ["s3:PutObject"]
        Resource = "${aws_s3_bucket.site.arn}/cryptics/*"
      },
    ]
    publish = [
      {
        Effect   = "Allow"
        Action   = ["s3:PutObject"]
        Resource = "${aws_s3_bucket.site.arn}/cryptics/*"
      },
    ]
  }
}

resource "aws_iam_role" "queue" {
  for_each = local.queue_functions

  name = "cryptic_${each.key}"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action    = "sts:AssumeRole"
      Effect    = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy" "queue" {
  for_each = local.queue_functions

  name = "cryptic_${each.key}_clues"
  role = aws_iam_role.queue[each.key].id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = concat([
      {
        # Listing also makes a missing clue a 404 rather than access denied.
        Effect   = "Allow"
        Action   = ["s3:ListBucket"]
        Resource = [aws_s3_bucket.queue.arn, aws_s3_bucket.site.arn]
      },
      {
        Effect = "Allow"
        Action = ["s3:GetObject"]
        Resource = [
          "${aws_s3_bucket.queue.arn}/cryptics/*",
          "${aws_s3_bucket.site.arn}/cryptics/*",
        ]
      },
    ], each.value)
  })
}

resource "aws_iam_role_policy_attachment" "queue_logs" {
  for_each = local.queue_functions

  role       = aws_iam_role.queue[each.key].name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_cloudwatch_log_group" "queue" {
  for_each = local.queue_functions

  name              = "/aws/lambda/cryptic_${each.key}"
  retention_in_days = 14
}

# The editor API. Its function URL only accepts requests signed by CloudFront,
# and it checks the Auth0 token itself.
resource "aws_lambda_function" "editor" {
  function_name    = "cryptic_editor"
  filename         = data.archive_file.lambda.output_path
  source_code_hash = data.archive_file.lambda.output_base64sha256
  role             = aws_iam_role.queue["editor"].arn
  handler          = "index.handler"
  runtime          = "nodejs26.x"
  memory_size      = 256
  timeout          = 15

  # One person uses it; this caps the cost of a flood of requests.
  reserved_concurrent_executions = 2

  environment {
    variables = {
      QUEUE_BUCKET   = aws_s3_bucket.queue.id
      SITE_BUCKET    = aws_s3_bucket.site.id
      FEEDBACK_TABLE = aws_dynamodb_table.feedback.name
      AUDIENCE       = local.auth0_audience
      JWKS_URI       = "https://${local.auth0_tenant_domain}/.well-known/jwks.json"
      TOKEN_ISSUER   = join(",", local.auth0_issuers)
      ADMINS         = var.EDITOR_ADMINS
    }
  }

  depends_on = [aws_cloudwatch_log_group.queue]
}

resource "aws_lambda_function_url" "editor" {
  function_name      = aws_lambda_function.editor.function_name
  authorization_type = "AWS_IAM"
}

resource "aws_cloudfront_origin_access_control" "functions" {
  name                              = "cryptic-editor"
  origin_access_control_origin_type = "lambda"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# CloudFront needs both permissions to call a function URL.
resource "aws_lambda_permission" "editor_url" {
  statement_id           = "AllowCloudFrontInvokeFunctionUrl"
  action                 = "lambda:InvokeFunctionUrl"
  function_name          = aws_lambda_function.editor.function_name
  principal              = "cloudfront.amazonaws.com"
  source_arn             = aws_cloudfront_distribution.site.arn
  function_url_auth_type = "AWS_IAM"
}

resource "aws_lambda_permission" "editor_invoke" {
  statement_id             = "AllowCloudFrontInvokeFunction"
  action                   = "lambda:InvokeFunction"
  function_name            = aws_lambda_function.editor.function_name
  principal                = "cloudfront.amazonaws.com"
  source_arn               = aws_cloudfront_distribution.site.arn
  invoked_via_function_url = true
}

# Each clue's page and picture. It's public, so it can only read the site.
resource "aws_iam_role" "page" {
  name = "cryptic_page"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action    = "sts:AssumeRole"
      Effect    = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy" "page" {
  name = "cryptic_page_site"
  role = aws_iam_role.page.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        # Listing also makes a missing clue a 404 rather than access denied.
        Effect   = "Allow"
        Action   = ["s3:ListBucket"]
        Resource = aws_s3_bucket.site.arn
      },
      {
        Effect   = "Allow"
        Action   = ["s3:GetObject"]
        Resource = "${aws_s3_bucket.site.arn}/*"
      },
    ]
  })
}

resource "aws_iam_role_policy_attachment" "page_logs" {
  role       = aws_iam_role.page.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_cloudwatch_log_group" "page" {
  name              = "/aws/lambda/cryptic_page"
  retention_in_days = 14
}

resource "aws_lambda_function" "page" {
  function_name    = "cryptic_page"
  filename         = data.archive_file.lambda.output_path
  source_code_hash = data.archive_file.lambda.output_base64sha256
  role             = aws_iam_role.page.arn
  handler          = "index.page"
  runtime          = "nodejs26.x"
  # Mostly for the CPU that comes with it: chat apps don't wait long for a
  # picture.
  memory_size = 1024
  timeout     = 15

  # CloudFront caches the answers; this caps the cost of a flood of requests.
  reserved_concurrent_executions = 5

  environment {
    variables = {
      SITE_BUCKET = aws_s3_bucket.site.id
      SITE_URL    = local.site_url
    }
  }

  depends_on = [aws_cloudwatch_log_group.page]
}

resource "aws_lambda_function_url" "page" {
  function_name      = aws_lambda_function.page.function_name
  authorization_type = "AWS_IAM"
}

resource "aws_lambda_permission" "page_url" {
  statement_id           = "AllowCloudFrontInvokeFunctionUrl"
  action                 = "lambda:InvokeFunctionUrl"
  function_name          = aws_lambda_function.page.function_name
  principal              = "cloudfront.amazonaws.com"
  source_arn             = aws_cloudfront_distribution.site.arn
  function_url_auth_type = "AWS_IAM"
}

resource "aws_lambda_permission" "page_invoke" {
  statement_id             = "AllowCloudFrontInvokeFunction"
  action                   = "lambda:InvokeFunction"
  function_name            = aws_lambda_function.page.function_name
  principal                = "cloudfront.amazonaws.com"
  source_arn               = aws_cloudfront_distribution.site.arn
  invoked_via_function_url = true
}

# The publisher.
resource "aws_lambda_function" "publish" {
  function_name    = "cryptic_publish"
  filename         = data.archive_file.lambda.output_path
  source_code_hash = data.archive_file.lambda.output_base64sha256
  role             = aws_iam_role.queue["publish"].arn
  handler          = "index.publish"
  runtime          = "nodejs26.x"
  memory_size      = 256
  timeout          = 30

  environment {
    variables = {
      QUEUE_BUCKET       = aws_s3_bucket.queue.id
      SITE_BUCKET        = aws_s3_bucket.site.id
      SITE_URL           = local.site_url
      TELEGRAM_BOT_TOKEN = var.TELEGRAM_BOT_TOKEN
      TELEGRAM_CHAT_ID   = var.TELEGRAM_CHAT_ID
    }
  }

  depends_on = [aws_cloudwatch_log_group.queue]
}

# 8am in Singapore is midnight UTC.
resource "aws_cloudwatch_event_rule" "publish" {
  name                = "cryptic-publish"
  description         = "Fires every day at 8 AM in Singapore"
  schedule_expression = "cron(0 0 * * ? *)"
}

resource "aws_cloudwatch_event_target" "publish" {
  rule = aws_cloudwatch_event_rule.publish.name
  arn  = aws_lambda_function.publish.arn
}

resource "aws_lambda_permission" "publish" {
  statement_id  = "AllowDailyPublish"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.publish.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.publish.arn
}
