# The clue site's live pieces, made in jeremyyap/xword.sg's Terraform and taken
# over here as they are. xword.sg must stop managing them first. Delete this
# file once the first deploy has worked.

locals {
  imported_functions = toset(["editor", "publish"])
}

import {
  to = aws_acm_certificate.site
  id = "arn:aws:acm:us-east-1:511953983179:certificate/44523d0d-399f-413e-966c-7082b9db2272"
}

import {
  to = aws_s3_bucket.site
  id = "cryptic.jeremyy.dev"
}

import {
  to = aws_s3_bucket_public_access_block.site
  id = "cryptic.jeremyy.dev"
}

import {
  to = aws_s3_bucket_policy.site
  id = "cryptic.jeremyy.dev"
}

import {
  to = aws_cloudfront_origin_access_control.site
  id = "E1Y3HJVFGPZR96"
}

import {
  to = aws_cloudfront_origin_access_control.functions
  id = "EY4ZZP3H4PHDA"
}

import {
  to = aws_cloudfront_function.pages
  id = "cryptic-pages"
}

import {
  to = aws_cloudfront_distribution.site
  id = "E1GUBOC0FJDYL6"
}

import {
  to = aws_iam_role.page
  id = "cryptic_page"
}

import {
  to = aws_iam_role_policy.page
  id = "cryptic_page:cryptic_page_site"
}

import {
  to = aws_iam_role_policy_attachment.page_logs
  id = "cryptic_page/arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

import {
  to = aws_cloudwatch_log_group.page
  id = "/aws/lambda/cryptic_page"
}

import {
  to = aws_lambda_function.editor
  id = "cryptic_editor"
}

import {
  to = aws_lambda_function.page
  id = "cryptic_page"
}

import {
  to = aws_lambda_function.publish
  id = "cryptic_publish"
}

import {
  to = aws_lambda_function_url.editor
  id = "cryptic_editor"
}

import {
  to = aws_lambda_function_url.page
  id = "cryptic_page"
}

import {
  to = aws_lambda_permission.editor_url
  id = "cryptic_editor/AllowCloudFrontInvokeFunctionUrl"
}

import {
  to = aws_lambda_permission.editor_invoke
  id = "cryptic_editor/AllowCloudFrontInvokeFunction"
}

import {
  to = aws_lambda_permission.page_url
  id = "cryptic_page/AllowCloudFrontInvokeFunctionUrl"
}

import {
  to = aws_lambda_permission.page_invoke
  id = "cryptic_page/AllowCloudFrontInvokeFunction"
}

import {
  for_each = local.imported_functions
  to       = aws_iam_role.queue[each.key]
  id       = "cryptic_${each.key}"
}

import {
  for_each = local.imported_functions
  to       = aws_iam_role_policy.queue[each.key]
  id       = "cryptic_${each.key}:cryptic_${each.key}_clues"
}

import {
  for_each = local.imported_functions
  to       = aws_iam_role_policy_attachment.queue_logs[each.key]
  id       = "cryptic_${each.key}/arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

import {
  for_each = local.imported_functions
  to       = aws_cloudwatch_log_group.queue[each.key]
  id       = "/aws/lambda/cryptic_${each.key}"
}
