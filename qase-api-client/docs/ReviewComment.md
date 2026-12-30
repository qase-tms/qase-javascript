# ReviewComment


## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**hash** | **string** | Comment hash, unique identifier of the comment. | [optional] [default to undefined]
**content** | **string** | Comment text in Markdown. | [optional] [default to undefined]
**author_uuid** | **string** | Author UUID of the comment creator (see &#x60;GET /author&#x60;). | [optional] [default to undefined]
**attachments** | [**Array&lt;AttachmentHash&gt;**](AttachmentHash.md) |  | [optional] [default to undefined]
**created_at** | **string** |  | [optional] [default to undefined]
**updated_at** | **string** |  | [optional] [default to undefined]

## Example

```typescript
import { ReviewComment } from 'qase-api-client';

const instance: ReviewComment = {
    hash,
    content,
    author_uuid,
    attachments,
    created_at,
    updated_at,
};
```

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)
