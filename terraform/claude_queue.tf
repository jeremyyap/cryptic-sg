# Lets a Claude cloud session read and queue clues, as it can for XWord. It
# can't delete any, or write to the site. The user is made in jeremyyap/xword-sg
# (terraform/claude_read.tf).
resource "aws_iam_user_policy" "claude_queue" {
  name = "cryptic-claude-queue"
  user = "xword-claude-read"
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = "s3:ListBucket"
        Resource = [aws_s3_bucket.queue.arn, aws_s3_bucket.site.arn]
      },
      {
        # Queued clues go live at 8am on their date. The bucket keeps
        # overwritten ones for 30 days.
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:PutObject"]
        Resource = "${aws_s3_bucket.queue.arn}/cryptics/*"
      },
      {
        Effect   = "Allow"
        Action   = "s3:GetObject"
        Resource = "${aws_s3_bucket.site.arn}/cryptics/*"
      },
    ]
  })
}
