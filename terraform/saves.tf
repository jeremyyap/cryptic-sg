# --- Saves -----------------------------------------------------------------------
# Logged-in players' progress, at /api/saves. The function checks the Auth0 token
# itself, and keeps a row for each clue a player has started.

resource "aws_dynamodb_table" "saves" {
  name                        = "cryptic_saves"
  billing_mode                = "PAY_PER_REQUEST"
  hash_key                    = "userId"
  range_key                   = "item"
  deletion_protection_enabled = true

  attribute {
    name = "userId"
    type = "S"
  }

  attribute {
    name = "item"
    type = "S"
  }

  # Caps the cost of a flood of requests. The page tries again when it's busy.
  on_demand_throughput {
    max_read_request_units  = 200
    max_write_request_units = 25
  }
}

resource "aws_iam_role" "saves" {
  name = "cryptic_saves"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action    = "sts:AssumeRole"
      Effect    = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy" "saves" {
  name = "cryptic_saves_table"
  role = aws_iam_role.saves.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["dynamodb:Query", "dynamodb:PutItem"]
      Resource = aws_dynamodb_table.saves.arn
    }]
  })
}

resource "aws_iam_role_policy_attachment" "saves_logs" {
  role       = aws_iam_role.saves.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_cloudwatch_log_group" "saves" {
  name              = "/aws/lambda/cryptic_saves"
  retention_in_days = 14
}

resource "aws_lambda_function" "saves" {
  function_name    = "cryptic_saves"
  filename         = data.archive_file.lambda.output_path
  source_code_hash = data.archive_file.lambda.output_base64sha256
  role             = aws_iam_role.saves.arn
  handler          = "index.saves"
  runtime          = "nodejs26.x"
  memory_size      = 256
  timeout          = 10

  # Caps the cost of a flood of requests.
  reserved_concurrent_executions = 5

  environment {
    variables = {
      SAVES_TABLE  = aws_dynamodb_table.saves.name
      AUDIENCE     = local.auth0_audience
      JWKS_URI     = "https://${local.auth0_tenant_domain}/.well-known/jwks.json"
      TOKEN_ISSUER = join(",", local.auth0_issuers)
    }
  }

  depends_on = [aws_cloudwatch_log_group.saves]
}

resource "aws_lambda_function_url" "saves" {
  function_name      = aws_lambda_function.saves.function_name
  authorization_type = "AWS_IAM"
}

resource "aws_lambda_permission" "saves_url" {
  statement_id           = "AllowCloudFrontInvokeFunctionUrl"
  action                 = "lambda:InvokeFunctionUrl"
  function_name          = aws_lambda_function.saves.function_name
  principal              = "cloudfront.amazonaws.com"
  source_arn             = aws_cloudfront_distribution.site.arn
  function_url_auth_type = "AWS_IAM"
}

resource "aws_lambda_permission" "saves_invoke" {
  statement_id             = "AllowCloudFrontInvokeFunction"
  action                   = "lambda:InvokeFunction"
  function_name            = aws_lambda_function.saves.function_name
  principal                = "cloudfront.amazonaws.com"
  source_arn               = aws_cloudfront_distribution.site.arn
  invoked_via_function_url = true
}
